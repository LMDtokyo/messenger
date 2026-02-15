package main

import (
	"context"
	"net"
	"os"
	"os/signal"
	"syscall"

	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"go.uber.org/zap"
	"google.golang.org/grpc"
	"google.golang.org/grpc/keepalive"
	"google.golang.org/grpc/reflection"

	keypb "github.com/novamsg/backend/api/proto/keys"
	"github.com/novamsg/backend/internal/keyservice/handler"
	"github.com/novamsg/backend/internal/keyservice/repository"
	"github.com/novamsg/backend/internal/keyservice/usecase"
	"github.com/novamsg/backend/pkg/logger"
)

func main() {
	log := logger.New("keyservice")
	defer log.Sync()

	pool, err := pgxpool.New(context.Background(), envOr("DATABASE_URL", "postgres://nova:nova@localhost:5432/nova?sslmode=disable"))
	if err != nil {
		log.Fatal("failed to connect to postgres", zap.Error(err))
	}
	defer pool.Close()

	repo := repository.NewPostgresKeyBundleRepo(pool)
	botKeyRepo := repository.NewPostgresBotKeyRepo(pool)
	uploadUC := usecase.NewUploadBundle(repo)
	getUC := usecase.NewGetBundle(repo)
	registerBotKeyUC := usecase.NewRegisterBotKey(botKeyRepo)
	srv := handler.NewKeyServer(uploadUC, getUC, repo, registerBotKeyUC)

	grpcServer := grpc.NewServer(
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
	keypb.RegisterKeyServiceServer(grpcServer, srv)

	if os.Getenv("ENV") != "prod" {
		reflection.Register(grpcServer)
	}

	port := envOr("SERVICE_PORT", "9095")
	lis, err := net.Listen("tcp", ":"+port)
	if err != nil {
		log.Fatal("failed to listen", zap.Error(err))
	}

	go func() {
		log.Info("keyservice started", zap.String("port", port))
		if err := grpcServer.Serve(lis); err != nil {
			log.Fatal("grpc serve error", zap.Error(err))
		}
	}()

	sig := make(chan os.Signal, 1)
	signal.Notify(sig, syscall.SIGINT, syscall.SIGTERM)
	<-sig

	grpcServer.GracefulStop()
	log.Info("keyservice stopped")
}

func envOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
