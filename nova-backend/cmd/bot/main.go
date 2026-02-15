package main

import (
	"context"
	"net"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/redis/go-redis/v9"
	"go.uber.org/zap"
	"google.golang.org/grpc"
	"google.golang.org/grpc/credentials/insecure"
	"google.golang.org/grpc/keepalive"
	"google.golang.org/grpc/reflection"

	pb "github.com/novamsg/backend/api/proto/bot"
	mediapb "github.com/novamsg/backend/api/proto/media"
	"github.com/novamsg/backend/internal/bot/handler"
	"github.com/novamsg/backend/internal/bot/repository"
	"github.com/novamsg/backend/internal/bot/service"
	"github.com/novamsg/backend/internal/bot/usecase"
	natsutil "github.com/novamsg/backend/pkg/nats"
	"github.com/novamsg/backend/pkg/jwtutil"
	"github.com/novamsg/backend/pkg/logger"
)

func main() {
	log := logger.New("bot")
	defer log.Sync()

	ctx := context.Background()

	pgPool, err := pgxpool.New(ctx, os.Getenv("POSTGRES_URL"))
	if err != nil {
		log.Fatal("failed to connect to postgres", zap.Error(err))
	}
	defer pgPool.Close()

	jwtValidator, err := jwtutil.NewJWTValidator()
	if err != nil {
		log.Fatal("failed to initialize jwt validator", zap.Error(err))
	}

	dfAddr := os.Getenv("DRAGONFLY_ADDR")
	if dfAddr == "" {
		dfAddr = "localhost:6379"
	}
	dfClient := redis.NewClient(&redis.Options{Addr: dfAddr})
	defer dfClient.Close()

	nc, err := natsutil.Connect(envOrDefault("NATS_URL", "nats://localhost:4222"))
	if err != nil {
		log.Fatal("failed to connect to nats", zap.Error(err))
	}
	defer nc.Close()

	js, err := natsutil.NewJetStream(nc)
	if err != nil {
		log.Fatal("failed to init jetstream", zap.Error(err))
	}

	_, err = natsutil.EnsureStream(ctx, js, "BOT_CALLBACKS", []string{"bot.callbacks.>"})
	if err != nil {
		log.Fatal("failed to ensure nats stream", zap.Error(err))
	}

	mediaAddr := envOrDefault("MEDIA_ADDR", "localhost:9093")
	mediaConn, err := grpc.NewClient(mediaAddr, grpc.WithTransportCredentials(insecure.NewCredentials()))
	if err != nil {
		log.Fatal("failed to connect to media service", zap.Error(err))
	}
	defer mediaConn.Close()
	mediaClient := mediapb.NewMediaServiceClient(mediaConn)

	botRepo := repository.NewPostgresBotRepo(pgPool)
	convRepo := repository.NewPostgresConvRepo(pgPool)
	pgUpdates := repository.NewPostgresUpdateRepo(pgPool)
	dfUpdates := repository.NewDragonflyUpdateRepo(dfClient)
	dualUpdates := repository.NewDualUpdateRepo(pgUpdates, dfUpdates)
	webhookRepo := repository.NewPostgresWebhookRepo(pgPool)
	retryRepo := repository.NewDragonflyRetryRepo(dfClient)
	commandRepo := repository.NewPostgresCommandRepo(pgPool)

	registerUC := usecase.NewRegisterBot(botRepo)
	getUC := usecase.NewGetBot(botRepo)
	listUC := usecase.NewListBots(botRepo)
	revokeUC := usecase.NewRevokeBot(botRepo)
	sendUC := usecase.NewSendBotMessage(botRepo, convRepo)
	startUC := usecase.NewStartConversation(botRepo, convRepo)
	novafather := usecase.NewNovaFather(botRepo, registerUC, dfClient)
	if err := novafather.EnsureExists(ctx); err != nil {
		log.Fatal("failed to seed novafather", zap.Error(err))
	}
	getUpdatesUC := usecase.NewGetUpdates(botRepo, dualUpdates)
	setWebhookUC := usecase.NewSetWebhook(botRepo, webhookRepo)
	sendU2BotUC := usecase.NewSendUserToBot(botRepo, convRepo, dualUpdates, novafather, webhookRepo, retryRepo)
	sendCallbackUC := usecase.NewSendCallback(botRepo, convRepo, dualUpdates, js)
	sendMediaUC := usecase.NewSendMedia(botRepo, convRepo, mediaClient)
	confirmMediaUC := usecase.NewConfirmMedia(botRepo, mediaClient)
	setCommandsUC := usecase.NewSetCommands(botRepo, commandRepo)
	getCommandsUC := usecase.NewGetCommands(commandRepo)

	deliverUC := usecase.NewDeliverWebhook(webhookRepo, retryRepo)
	dispatcher := service.NewWebhookDispatcher(deliverUC, retryRepo)
	cleaner := service.NewUpdateCleaner(dfUpdates)

	botHandler := handler.NewBotGRPCHandler(
		jwtValidator, registerUC, getUC, listUC, revokeUC, sendUC, startUC,
		getUpdatesUC, setWebhookUC, sendU2BotUC,
		sendCallbackUC, sendMediaUC, confirmMediaUC, setCommandsUC, getCommandsUC,
	)

	port := os.Getenv("SERVICE_PORT")
	if port == "" {
		port = "9096"
	}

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
	pb.RegisterBotServiceServer(srv, botHandler)

	if os.Getenv("ENV") != "prod" {
		reflection.Register(srv)
	}

	dispatchCtx, dispatchCancel := context.WithCancel(context.Background())
	go dispatcher.Run(dispatchCtx)
	go cleaner.Run(dispatchCtx)

	go func() {
		sig := make(chan os.Signal, 1)
		signal.Notify(sig, syscall.SIGINT, syscall.SIGTERM)
		<-sig
		log.Info("shutting down bot service")
		dispatchCancel()
		nc.Close()
		srv.GracefulStop()
	}()

	log.Info("bot service started", zap.String("port", port))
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
