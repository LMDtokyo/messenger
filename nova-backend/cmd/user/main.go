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

	pb "github.com/novamsg/backend/api/proto/user"
	"github.com/novamsg/backend/internal/user/handler"
	"github.com/novamsg/backend/internal/user/repository"
	"github.com/novamsg/backend/internal/user/usecase"
	"github.com/novamsg/backend/pkg/jwtutil"
	"github.com/novamsg/backend/pkg/logger"
)

func main() {
	log := logger.New("user")
	defer log.Sync()

	ctx := context.Background()

	pool, err := pgxpool.New(ctx, envOrDefault("POSTGRES_URL", "postgres://nova:nova@localhost:5432/nova?sslmode=disable"))
	if err != nil {
		log.Fatal("failed to connect to postgres", zap.Error(err))
	}
	defer pool.Close()

	jwtValidator, err := jwtutil.NewJWTValidator()
	if err != nil {
		log.Fatal("failed to initialize jwt validator", zap.Error(err))
	}

	contactRepo := repository.NewPostgresContactRepo(pool)
	settingsRepo := repository.NewPostgresSettingsRepo(pool)

	addContactUC := usecase.NewAddContact(contactRepo)
	removeContactUC := usecase.NewRemoveContact(contactRepo)
	getContactsUC := usecase.NewGetContacts(contactRepo)
	updateContactUC := usecase.NewUpdateContact(contactRepo)
	syncContactsUC := usecase.NewSyncContacts(contactRepo)
	saveSettingsUC := usecase.NewSaveSettings(settingsRepo)
	loadSettingsUC := usecase.NewLoadSettings(settingsRepo)

	userHandler := handler.NewUserGRPCHandler(
		jwtValidator,
		addContactUC, removeContactUC, getContactsUC, updateContactUC,
		syncContactsUC, saveSettingsUC, loadSettingsUC,
	)

	port := envOrDefault("SERVICE_PORT", "9093")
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
	pb.RegisterUserServiceServer(srv, userHandler)

	if os.Getenv("ENV") != "prod" {
		reflection.Register(srv)
	}

	go func() {
		sig := make(chan os.Signal, 1)
		signal.Notify(sig, syscall.SIGINT, syscall.SIGTERM)
		<-sig
		log.Info("shutting down user service")
		srv.GracefulStop()
	}()

	log.Info("user service started", zap.String("port", port))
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
