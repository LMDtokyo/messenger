package main

import (
	"context"
	"net"
	"os"
	"os/signal"
	"syscall"

	"github.com/redis/go-redis/v9"
	"time"

	"go.uber.org/zap"
	"google.golang.org/grpc"
	"google.golang.org/grpc/keepalive"
	"google.golang.org/grpc/reflection"

	pb "github.com/novamsg/backend/api/proto/presence"
	"github.com/novamsg/backend/internal/presence/handler"
	"github.com/novamsg/backend/internal/presence/repository"
	"github.com/novamsg/backend/internal/presence/usecase"
	"github.com/novamsg/backend/pkg/logger"
)

func main() {
	log := logger.New("presence")
	defer log.Sync()

	ctx := context.Background()

	rdb := redis.NewClient(&redis.Options{
		Addr: envOrDefault("DRAGONFLY_ADDR", "localhost:6379"),
	})
	defer rdb.Close()

	if err := rdb.Ping(ctx).Err(); err != nil {
		log.Fatal("failed to connect to dragonfly", zap.Error(err))
	}

	store := repository.NewDragonflyPresenceStore(rdb)

	getStatusUC := usecase.NewGetStatus(store)
	getBulkUC := usecase.NewGetBulkStatus(store)
	setStatusUC := usecase.NewSetStatus(store)

	presenceHandler := handler.NewPresenceGRPCHandler(getStatusUC, getBulkUC, setStatusUC)

	port := envOrDefault("SERVICE_PORT", "9090")
	lis, err := net.Listen("tcp", ":"+port)
	if err != nil {
		log.Fatal("failed to listen", zap.Error(err))
	}

	srv := grpc.NewServer(
		grpc.KeepaliveParams(keepalive.ServerParameters{
			MaxConnectionIdle:     5 * time.Minute,
			MaxConnectionAge:      30 * time.Minute,
			MaxConnectionAgeGrace: 10 * time.Second,
			Time:                  1 * time.Minute,
			Timeout:               20 * time.Second,
		}),
		grpc.KeepaliveEnforcementPolicy(keepalive.EnforcementPolicy{
			MinTime:             30 * time.Second,
			PermitWithoutStream: false,
		}),
	)
	pb.RegisterPresenceServiceServer(srv, presenceHandler)
	if os.Getenv("ENV") != "prod" {
		reflection.Register(srv)
	}

	go func() {
		sig := make(chan os.Signal, 1)
		signal.Notify(sig, syscall.SIGINT, syscall.SIGTERM)
		<-sig
		log.Info("shutting down presence service")
		srv.GracefulStop()
	}()

	log.Info("presence service started", zap.String("port", port))
	if err := srv.Serve(lis); err != nil {
		log.Fatal("grpc server error", zap.Error(err))
	}
}

func envOrDefault(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
