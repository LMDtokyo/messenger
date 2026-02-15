package main

import (
	"context"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/redis/go-redis/v9"
	"go.uber.org/zap"
	"google.golang.org/grpc"
	"google.golang.org/grpc/credentials/insecure"

	presencepb "github.com/novamsg/backend/api/proto/presence"
	"github.com/novamsg/backend/internal/auth/usecase"
	gwHandler "github.com/novamsg/backend/internal/gateway/handler"
	"github.com/novamsg/backend/internal/gateway/repository"
	"github.com/novamsg/backend/pkg/logger"
	natsutil "github.com/novamsg/backend/pkg/nats"
)

func main() {
	log := logger.New("wsgateway")
	defer log.Sync()

	jwtIssuer, err := usecase.NewJWTIssuer()
	if err != nil {
		log.Fatal("failed to init jwt issuer", zap.Error(err))
	}

	rdb := redis.NewClient(&redis.Options{
		Addr: envOrDefault("DRAGONFLY_ADDR", "localhost:6379"),
	})
	defer rdb.Close()

	nc, err := natsutil.Connect(envOrDefault("NATS_URL", "nats://localhost:4222"))
	if err != nil {
		log.Fatal("failed to connect to nats", zap.Error(err))
	}
	defer nc.Close()

	js, err := natsutil.NewJetStream(nc)
	if err != nil {
		log.Fatal("failed to init jetstream", zap.Error(err))
	}

	presenceConn, err := grpc.NewClient(
		envOrDefault("PRESENCE_ADDR", "localhost:9092"),
		grpc.WithTransportCredentials(insecure.NewCredentials()),
	)
	if err != nil {
		log.Fatal("failed to connect to presence service", zap.Error(err))
	}
	defer presenceConn.Close()
	presenceClient := presencepb.NewPresenceServiceClient(presenceConn)

	registry := repository.NewDragonflySessionRegistry(rdb)
	gatewayID := envOrDefault("GATEWAY_ID", "gw-01")
	port := envOrDefault("WS_PORT", "9080")

	server := gwHandler.NewHTTPServer(gatewayID, jwtIssuer, registry, presenceClient, nc, js, log)

	srv := &http.Server{
		Addr:        ":" + port,
		Handler:     server.Handler(),
		ReadTimeout: 10 * time.Second,
		IdleTimeout: 120 * time.Second,
	}

	go func() {
		ticker := time.NewTicker(30 * time.Second)
		defer ticker.Stop()
		for range ticker.C {
			log.Info("gateway stats", zap.Int64("connections", server.ConnCount()))
		}
	}()

	go func() {
		log.Info("ws gateway starting", zap.String("port", port), zap.String("gateway_id", gatewayID))
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatal("server error", zap.Error(err))
		}
	}()

	sig := make(chan os.Signal, 1)
	signal.Notify(sig, syscall.SIGINT, syscall.SIGTERM)
	<-sig

	log.Info("shutting down ws gateway")
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	srv.Shutdown(ctx)
	log.Info("ws gateway stopped")
}

func envOrDefault(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
