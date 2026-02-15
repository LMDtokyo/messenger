package main

import (
	"context"
	"net"
	"os"
	"os/signal"
	"syscall"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/redis/go-redis/v9"
	"go.uber.org/zap"
	"time"

	"google.golang.org/grpc"
	"google.golang.org/grpc/keepalive"
	"google.golang.org/grpc/reflection"

	pb "github.com/novamsg/backend/api/proto/auth"
	"github.com/novamsg/backend/internal/auth/handler"
	"github.com/novamsg/backend/internal/auth/repository"
	"github.com/novamsg/backend/internal/auth/usecase"
	"github.com/novamsg/backend/pkg/logger"
)

func main() {
	log := logger.New("auth")
	defer log.Sync()

	ctx := context.Background()

	pgPool, err := pgxpool.New(ctx, os.Getenv("POSTGRES_URL"))
	if err != nil {
		log.Fatal("failed to connect to postgres", zap.Error(err))
	}
	defer pgPool.Close()

	rdb := redis.NewClient(&redis.Options{
		Addr: os.Getenv("DRAGONFLY_ADDR"),
	})
	defer rdb.Close()

	if err := rdb.Ping(ctx).Err(); err != nil {
		log.Fatal("failed to connect to dragonfly", zap.Error(err))
	}

	jwtIssuer, err := usecase.NewJWTIssuer()
	if err != nil {
		log.Fatal("failed to initialize jwt issuer", zap.Error(err))
	}

	userRepo := repository.NewPostgresUserRepo(pgPool)
	sessionRepo := repository.NewPostgresSessionRepo(pgPool)
	challengeStore := repository.NewDragonflyChallengeStore(rdb)

	registerUC := usecase.NewRegisterDevice(userRepo, sessionRepo, jwtIssuer)
	challengeUC := usecase.NewGetChallenge(userRepo, challengeStore)
	verifyUC := usecase.NewVerifySignature(userRepo, sessionRepo, challengeStore, jwtIssuer)
	refreshUC := usecase.NewRefreshToken(sessionRepo, jwtIssuer)
	listSessionsUC := usecase.NewListSessions(sessionRepo)
	revokeUC := usecase.NewRevokeDevice(sessionRepo)

	authHandler := handler.NewAuthGRPCHandler(registerUC, challengeUC, verifyUC, refreshUC, listSessionsUC, revokeUC, jwtIssuer)

	port := os.Getenv("SERVICE_PORT")
	if port == "" {
		port = "9090"
	}

	lis, err := net.Listen("tcp", ":"+port)
	if err != nil {
		log.Fatal("failed to listen", zap.Error(err))
	}

	srv := grpc.NewServer(
		grpc.KeepaliveParams(keepalive.ServerParameters{
			MaxConnectionIdle:     5 * time.Minute,  // close idle connections
			MaxConnectionAge:      30 * time.Minute,  // force reconnect — limits zombie streams
			MaxConnectionAgeGrace: 10 * time.Second,  // grace period for in-flight RPCs
			Time:                  1 * time.Minute,   // keepalive ping interval
			Timeout:               20 * time.Second,  // keepalive ping timeout
		}),
		grpc.KeepaliveEnforcementPolicy(keepalive.EnforcementPolicy{
			MinTime:             30 * time.Second, // min interval between client pings
			PermitWithoutStream: false,            // no pings without active streams
		}),
	)
	pb.RegisterAuthServiceServer(srv, authHandler)

	// Reflection exposes full API schema — disable in production
	if os.Getenv("ENV") != "prod" {
		reflection.Register(srv)
	}

	go func() {
		sig := make(chan os.Signal, 1)
		signal.Notify(sig, syscall.SIGINT, syscall.SIGTERM)
		<-sig
		log.Info("shutting down auth service")
		srv.GracefulStop()
	}()

	log.Info("auth service started", zap.String("port", port))
	if err := srv.Serve(lis); err != nil {
		log.Fatal("grpc server error", zap.Error(err))
	}
}
