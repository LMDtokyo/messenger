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

	pb "github.com/novamsg/backend/api/proto/group"
	"github.com/novamsg/backend/internal/group/handler"
	"github.com/novamsg/backend/internal/group/repository"
	"github.com/novamsg/backend/internal/group/usecase"
	"github.com/novamsg/backend/pkg/jwtutil"
	"github.com/novamsg/backend/pkg/logger"
)

func main() {
	log := logger.New("group")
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

	groupRepo := repository.NewPostgresGroupRepo(pool)
	memberRepo := repository.NewPostgresMemberRepo(pool)
	inviteRepo := repository.NewPostgresInviteRepo(pool)

	createGroupUC := usecase.NewCreateGroup(groupRepo, memberRepo)
	getGroupUC := usecase.NewGetGroup(groupRepo, memberRepo)
	updateGroupUC := usecase.NewUpdateGroup(groupRepo, memberRepo)
	deleteGroupUC := usecase.NewDeleteGroup(groupRepo, memberRepo)
	listGroupsUC := usecase.NewListGroups(groupRepo)
	addMemberUC := usecase.NewAddMember(groupRepo, memberRepo)
	removeMemberUC := usecase.NewRemoveMember(memberRepo)
	updateRoleUC := usecase.NewUpdateRole(memberRepo)
	getMembersUC := usecase.NewGetMembers(memberRepo)
	leaveGroupUC := usecase.NewLeaveGroup(memberRepo)
	createInviteUC := usecase.NewCreateInvite(memberRepo, inviteRepo)
	joinByInviteUC := usecase.NewJoinByInvite(groupRepo, memberRepo, inviteRepo)
	revokeInviteUC := usecase.NewRevokeInvite(memberRepo, inviteRepo)

	groupHandler := handler.NewGroupGRPCHandler(
		jwtValidator,
		createGroupUC, getGroupUC, updateGroupUC, deleteGroupUC,
		listGroupsUC, addMemberUC, removeMemberUC, updateRoleUC,
		getMembersUC, leaveGroupUC, createInviteUC, joinByInviteUC, revokeInviteUC,
	)

	port := envOrDefault("SERVICE_PORT", "9095")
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
	pb.RegisterGroupServiceServer(srv, groupHandler)

	if os.Getenv("ENV") != "prod" {
		reflection.Register(srv)
	}

	go func() {
		sig := make(chan os.Signal, 1)
		signal.Notify(sig, syscall.SIGINT, syscall.SIGTERM)
		<-sig
		log.Info("shutting down group service")
		srv.GracefulStop()
	}()

	log.Info("group service started", zap.String("port", port))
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
