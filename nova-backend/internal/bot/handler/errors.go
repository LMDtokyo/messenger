package handler

import (
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"

	pb "github.com/novamsg/backend/api/proto/bot"
	"github.com/novamsg/backend/internal/bot/domain"
	"github.com/novamsg/backend/internal/bot/usecase"
)

func toBotInfo(b *domain.Bot) *pb.BotInfo {
	return &pb.BotInfo{
		BotId:       b.BotID,
		OwnerId:     b.OwnerID,
		DisplayName: b.DisplayName,
		Description: b.Description,
		AvatarUrl:   b.AvatarURL,
		CreatedAt:   b.CreatedAt.Unix(),
		Active:      b.Active,
	}
}

func mapError(err error) error {
	switch err {
	case usecase.ErrEmptyDisplayName, usecase.ErrEmptyBotID,
		usecase.ErrEmptyToken, usecase.ErrEmptyRecipient, usecase.ErrEmptyContent,
		usecase.ErrWebhookNotHTTPS, usecase.ErrEmptyCallbackData, usecase.ErrEmptyMessageID,
		usecase.ErrEmptyMediaID, usecase.ErrInvalidSize,
		usecase.ErrTooManyCommands, usecase.ErrInvalidCommand:
		return status.Error(codes.InvalidArgument, err.Error())
	case domain.ErrBotNotFound:
		return status.Error(codes.NotFound, err.Error())
	case domain.ErrBotInactive:
		return status.Error(codes.FailedPrecondition, err.Error())
	case domain.ErrNotConversation:
		return status.Error(codes.PermissionDenied, err.Error())
	case domain.ErrNotOwner:
		return status.Error(codes.PermissionDenied, err.Error())
	default:
		return status.Error(codes.Internal, "internal error")
	}
}
