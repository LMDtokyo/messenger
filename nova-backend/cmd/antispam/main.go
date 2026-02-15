package main

import (
	"context"
	"net"
	"os"
	"os/signal"
	"syscall"

	"github.com/redis/go-redis/v9"
	"go.uber.org/zap"
	"google.golang.org/grpc"
	"google.golang.org/grpc/reflection"

	pb "github.com/novamsg/backend/api/proto/antispam"
	"github.com/novamsg/backend/internal/antispam/handler"
	"github.com/novamsg/backend/internal/antispam/repository"
	"github.com/novamsg/backend/internal/antispam/usecase"
	"github.com/novamsg/backend/pkg/logger"
	"github.com/novamsg/backend/pkg/zkp"
)

func main() {
	log := logger.New("antispam")
	defer log.Sync()

	ctx := context.Background()

	rdb := redis.NewClient(&redis.Options{
		Addr: envOrDefault("DRAGONFLY_ADDR", "localhost:6379"),
	})
	defer rdb.Close()

	if err := rdb.Ping(ctx).Err(); err != nil {
		log.Fatal("failed to connect to dragonfly", zap.Error(err))
	}

	vkPath := envOrDefault("ZKP_VK_PATH", "./keys/zkp_vk.bin")
	verifier, err := zkp.NewVerifier(vkPath)
	if err != nil {
		log.Fatal("failed to init zkp verifier", zap.Error(err))
	}

	nullifierStore := repository.NewDragonflyNullifierStore(rdb)

	validateProofUC := usecase.NewValidateProof(verifier, nullifierStore)
	validatePowUC := usecase.NewValidatePoW()

	antispamHandler := handler.NewAntiSpamGRPCHandler(validateProofUC, validatePowUC)

	port := envOrDefault("SERVICE_PORT", "9090")
	lis, err := net.Listen("tcp", ":"+port)
	if err != nil {
		log.Fatal("failed to listen", zap.Error(err))
	}

	srv := grpc.NewServer()
	pb.RegisterAntiSpamServiceServer(srv, antispamHandler)
	if os.Getenv("ENV") != "prod" {
		reflection.Register(srv)
	}

	go func() {
		sig := make(chan os.Signal, 1)
		signal.Notify(sig, syscall.SIGINT, syscall.SIGTERM)
		<-sig
		log.Info("shutting down antispam service")
		srv.GracefulStop()
	}()

	log.Info("antispam service started", zap.String("port", port))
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
