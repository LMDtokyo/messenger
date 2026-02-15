package main

import (
	"context"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"go.uber.org/zap"
	"google.golang.org/grpc"
	"google.golang.org/grpc/credentials/insecure"

	"github.com/novamsg/backend/internal/apigateway"
	"github.com/novamsg/backend/pkg/logger"
)

func main() {
	log := logger.New("gateway")
	defer log.Sync()

	authConn := dial(envOr("AUTH_ADDR", "localhost:9090"), log)
	defer authConn.Close()
	chatConn := dial(envOr("CHAT_ADDR", "localhost:9091"), log)
	defer chatConn.Close()
	presenceConn := dial(envOr("PRESENCE_ADDR", "localhost:9092"), log)
	defer presenceConn.Close()
	mediaConn := dial(envOr("MEDIA_ADDR", "localhost:9094"), log)
	defer mediaConn.Close()
	keyConn := dial(envOr("KEY_ADDR", "localhost:9095"), log)
	defer keyConn.Close()
	userConn := dial(envOr("USER_ADDR", "localhost:9093"), log)
	defer userConn.Close()
	botConn := dial(envOr("BOT_ADDR", "localhost:9096"), log)
	defer botConn.Close()
	backupConn := dial(envOr("BACKUP_ADDR", "localhost:9097"), log)
	defer backupConn.Close()
	groupConn := dial(envOr("GROUP_ADDR", "localhost:9098"), log)
	defer groupConn.Close()

	gw := apigateway.New(authConn, chatConn, presenceConn, mediaConn, keyConn, userConn, botConn, backupConn, groupConn, log)

	port := envOr("SERVICE_PORT", "8080")
	srv := &http.Server{
		Addr:           ":" + port,
		Handler:        http.MaxBytesHandler(gw.Handler(), 2<<20), // 2 MB max body
		ReadTimeout:    10 * time.Second,
		WriteTimeout:   30 * time.Second,
		IdleTimeout:    120 * time.Second,
		MaxHeaderBytes: 1 << 20, // 1 MB max headers
	}

	go func() {
		log.Info("api gateway started", zap.String("port", port))
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatal("server error", zap.Error(err))
		}
	}()

	sig := make(chan os.Signal, 1)
	signal.Notify(sig, syscall.SIGINT, syscall.SIGTERM)
	<-sig

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	srv.Shutdown(ctx)
	log.Info("api gateway stopped")
}

func dial(addr string, log *zap.Logger) *grpc.ClientConn {
	conn, err := grpc.NewClient(addr, grpc.WithTransportCredentials(insecure.NewCredentials()))
	if err != nil {
		log.Fatal("failed to dial grpc", zap.String("addr", addr), zap.Error(err))
	}
	return conn
}

func envOr(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
