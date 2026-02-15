package handler

import (
	"context"

	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"

	pb "github.com/novamsg/backend/api/proto/presence"
	"github.com/novamsg/backend/internal/presence/domain"
	"github.com/novamsg/backend/internal/presence/usecase"
)

type PresenceGRPCHandler struct {
	pb.UnimplementedPresenceServiceServer
	getStatus     *usecase.GetStatus
	getBulkStatus *usecase.GetBulkStatus
	setStatus     *usecase.SetStatus
}

func NewPresenceGRPCHandler(
	gs *usecase.GetStatus,
	gbs *usecase.GetBulkStatus,
	ss *usecase.SetStatus,
) *PresenceGRPCHandler {
	return &PresenceGRPCHandler{
		getStatus:     gs,
		getBulkStatus: gbs,
		setStatus:     ss,
	}
}

func (h *PresenceGRPCHandler) GetStatus(ctx context.Context, req *pb.GetStatusRequest) (*pb.GetStatusResponse, error) {
	if req.UserId == "" {
		return nil, status.Error(codes.InvalidArgument, "user_id is required")
	}

	out, err := h.getStatus.Execute(ctx, usecase.GetStatusInput{
		UserID: req.UserId,
	})
	if err != nil {
		return nil, mapError(err)
	}

	return &pb.GetStatusResponse{
		Presence: toProtoPresence(out.Info),
	}, nil
}

func (h *PresenceGRPCHandler) GetBulkStatus(ctx context.Context, req *pb.GetBulkStatusRequest) (*pb.GetBulkStatusResponse, error) {
	if len(req.UserIds) == 0 {
		return nil, status.Error(codes.InvalidArgument, "user_ids is required")
	}

	out, err := h.getBulkStatus.Execute(ctx, usecase.GetBulkStatusInput{
		UserIDs: req.UserIds,
	})
	if err != nil {
		return nil, mapError(err)
	}

	presences := make([]*pb.UserPresence, len(out.Infos))
	for i, info := range out.Infos {
		presences[i] = toProtoPresence(info)
	}

	return &pb.GetBulkStatusResponse{Presences: presences}, nil
}

func (h *PresenceGRPCHandler) SetStatus(ctx context.Context, req *pb.SetStatusRequest) (*pb.SetStatusResponse, error) {
	if req.UserId == "" {
		return nil, status.Error(codes.InvalidArgument, "user_id is required")
	}

	err := h.setStatus.Execute(ctx, usecase.SetStatusInput{
		UserID:    req.UserId,
		Online:    req.Online,
		GatewayID: req.GatewayId,
	})
	if err != nil {
		return nil, mapError(err)
	}

	return &pb.SetStatusResponse{}, nil
}

func toProtoPresence(info *domain.PresenceInfo) *pb.UserPresence {
	var lastSeen int64
	if !info.LastSeen.IsZero() {
		lastSeen = info.LastSeen.Unix()
	}
	return &pb.UserPresence{
		UserId:    info.UserID,
		Online:    info.Online,
		LastSeen:  lastSeen,
		GatewayId: info.GatewayID,
	}
}

func mapError(err error) error {
	switch err {
	case usecase.ErrTooManyIDs:
		return status.Error(codes.InvalidArgument, err.Error())
	default:
		return status.Error(codes.Internal, "internal error")
	}
}
