package main

import (
	"context"
	"net"
	"os"
	"os/signal"
	"strings"
	"syscall"

	"time"

	"github.com/gocql/gocql"
	"go.uber.org/zap"
	"google.golang.org/grpc"
	"google.golang.org/grpc/keepalive"
	"google.golang.org/grpc/reflection"

	pb "github.com/novamsg/backend/api/proto/chat"
	"github.com/novamsg/backend/internal/chat/handler"
	"github.com/novamsg/backend/internal/chat/repository"
	"github.com/novamsg/backend/internal/chat/usecase"
	"github.com/novamsg/backend/pkg/jwtutil"
	"github.com/novamsg/backend/pkg/logger"
	natsutil "github.com/novamsg/backend/pkg/nats"
	"github.com/novamsg/backend/pkg/scyllamigrate"
)

func main() {
	log := logger.New("chat")
	defer log.Sync()

	ctx := context.Background()

	hosts := strings.Split(envOrDefault("SCYLLA_HOSTS", "localhost:9042"), ",")
	cluster := gocql.NewCluster(hosts...)
	cluster.Keyspace = envOrDefault("SCYLLA_KEYSPACE", "nova")
	cluster.Consistency = gocql.Quorum
	cluster.PoolConfig.HostSelectionPolicy = gocql.TokenAwareHostPolicy(gocql.RoundRobinHostPolicy())

	scyllaSession, err := cluster.CreateSession()
	if err != nil {
		log.Fatal("failed to connect to scylladb", zap.Error(err))
	}
	defer scyllaSession.Close()

	scyllamigrate.Run(scyllaSession, log)

	nc, err := natsutil.Connect(envOrDefault("NATS_URL", "nats://localhost:4222"))
	if err != nil {
		log.Fatal("failed to connect to nats", zap.Error(err))
	}
	defer nc.Close()

	js, err := natsutil.NewJetStream(nc)
	if err != nil {
		log.Fatal("failed to init jetstream", zap.Error(err))
	}

	_, err = natsutil.EnsureStream(ctx, js, "CHAT_MESSAGES", []string{"chat.messages.>"})
	if err != nil {
		log.Fatal("failed to ensure nats stream", zap.Error(err))
	}

	jwtValidator, err := jwtutil.NewJWTValidator()
	if err != nil {
		log.Fatal("failed to initialize jwt validator", zap.Error(err))
	}

	messageRepo := repository.NewScyllaMessageRepo(scyllaSession)

	sendMsgUC := usecase.NewSendMessage(messageRepo, nc)
	getHistoryUC := usecase.NewGetHistory(messageRepo)
	ackMsgUC := usecase.NewAckMessage(messageRepo, nc)
	searchMsgUC := usecase.NewSearchMessages(messageRepo)
	deleteMsgUC := usecase.NewDeleteMessage(messageRepo)
	getUserChatsUC := usecase.NewGetUserChats(messageRepo)

	chatHandler := handler.NewChatGRPCHandler(jwtValidator, sendMsgUC, getHistoryUC, ackMsgUC, searchMsgUC, deleteMsgUC, getUserChatsUC, log)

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
	pb.RegisterChatServiceServer(srv, chatHandler)

	if os.Getenv("ENV") != "prod" {
		reflection.Register(srv)
	}

	go func() {
		sig := make(chan os.Signal, 1)
		signal.Notify(sig, syscall.SIGINT, syscall.SIGTERM)
		<-sig
		log.Info("shutting down chat service")
		srv.GracefulStop()
	}()

	log.Info("chat service started", zap.String("port", port))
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
