package handler

import (
	"context"
	"errors"
	"time"

	"go.uber.org/zap"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/metadata"
	"google.golang.org/grpc/status"

	pb "github.com/novamsg/backend/api/proto/chat"
	"github.com/novamsg/backend/internal/chat/domain"
	"github.com/novamsg/backend/internal/chat/usecase"
	"github.com/novamsg/backend/pkg/jwtutil"
)

type ChatGRPCHandler struct {
	pb.UnimplementedChatServiceServer
	jwt            *jwtutil.JWTValidator
	sendMessage    *usecase.SendMessage
	getHistory     *usecase.GetHistory
	ackMessage     *usecase.AckMessage
	searchMessages *usecase.SearchMessages
	deleteMessage  *usecase.DeleteMessage
	getUserChats   *usecase.GetUserChats
	log            *zap.Logger
}

func NewChatGRPCHandler(
	jwt *jwtutil.JWTValidator,
	sm *usecase.SendMessage,
	gh *usecase.GetHistory,
	am *usecase.AckMessage,
	srch *usecase.SearchMessages,
	del *usecase.DeleteMessage,
	guc *usecase.GetUserChats,
	log *zap.Logger,
) *ChatGRPCHandler {
	return &ChatGRPCHandler{
		jwt:            jwt,
		sendMessage:    sm,
		getHistory:     gh,
		ackMessage:     am,
		searchMessages: srch,
		deleteMessage:  del,
		getUserChats:   guc,
		log:            log,
	}
}

func (h *ChatGRPCHandler) authenticate(ctx context.Context) (string, string, error) {
	return jwtutil.Authenticate(ctx, h.jwt, nil)
}

func (h *ChatGRPCHandler) SendMessage(ctx context.Context, req *pb.SendMessageRequest) (*pb.SendMessageResponse, error) {
	if _, _, err := h.authenticate(ctx); err != nil {
		return nil, err
	}

	if req.Message == nil {
		return nil, status.Error(codes.InvalidArgument, "message is required")
	}

	out, err := h.sendMessage.Execute(ctx, usecase.SendMessageInput{
		ChatID:               req.Message.ChatId,
		RecipientFingerprint: req.Message.RecipientFingerprint,
		SealedEnvelope:       req.Message.SealedSenderEnvelope,
		ContentType:          uint8(req.Message.ContentType),
		TTLSeconds:           int(req.Message.TtlSeconds),
	})
	if err != nil {
		h.log.Warn("send message failed", zap.Error(err))
		return nil, mapError(err)
	}

	return &pb.SendMessageResponse{
		Meta: &pb.MessageMeta{
			ChatId:               req.Message.ChatId,
			MessageId:            out.MessageID,
			Timestamp:            out.Timestamp.Unix(),
			RecipientFingerprint: req.Message.RecipientFingerprint,
			ContentType:          req.Message.ContentType,
		},
	}, nil
}

func (h *ChatGRPCHandler) GetHistory(ctx context.Context, req *pb.GetHistoryRequest) (*pb.GetHistoryResponse, error) {
	if _, _, err := h.authenticate(ctx); err != nil {
		return nil, err
	}

	if req.ChatId == "" {
		return nil, status.Error(codes.InvalidArgument, "chat_id is required")
	}

	limit := int(req.Limit)
	if limit == 0 {
		limit = 50
	}

	before := time.Now()
	if req.BeforeTimestamp > 0 {
		before = time.Unix(req.BeforeTimestamp, 0)
	}

	out, err := h.getHistory.Execute(ctx, usecase.GetHistoryInput{
		ChatID: req.ChatId,
		Before: before,
		Limit:  limit,
	})
	if err != nil {
		return nil, mapError(err)
	}

	return &pb.GetHistoryResponse{Messages: toProtoMessages(out.Messages)}, nil
}

func (h *ChatGRPCHandler) AckMessage(ctx context.Context, req *pb.AckMessageRequest) (*pb.AckMessageResponse, error) {
	fingerprint, _, err := h.authenticate(ctx)
	if err != nil {
		return nil, err
	}

	if req.Receipt == nil {
		return nil, status.Error(codes.InvalidArgument, "receipt is required")
	}

	var senderFP string
	if md, ok := metadata.FromIncomingContext(ctx); ok {
		if vals := md.Get("x-sender-fingerprint"); len(vals) > 0 {
			senderFP = vals[0]
		}
	}

	err = h.ackMessage.Execute(ctx, usecase.AckMessageInput{
		ChatID:               req.Receipt.ChatId,
		MessageID:            req.Receipt.MessageId,
		RecipientFingerprint: fingerprint,
		SenderFingerprint:    senderFP,
		Status:               uint8(req.Receipt.Status),
	})
	if err != nil {
		return nil, mapError(err)
	}

	return &pb.AckMessageResponse{}, nil
}

func (h *ChatGRPCHandler) SearchMessages(ctx context.Context, req *pb.SearchMessagesRequest) (*pb.SearchMessagesResponse, error) {
	if _, _, err := h.authenticate(ctx); err != nil {
		return nil, err
	}

	if req.ChatId == "" {
		return nil, status.Error(codes.InvalidArgument, "chat_id is required")
	}

	limit := int(req.Limit)
	if limit == 0 {
		limit = 50
	}

	from := time.Unix(req.FromTimestamp, 0)
	to := time.Unix(req.ToTimestamp, 0)
	if req.ToTimestamp == 0 {
		to = time.Now()
	}

	out, err := h.searchMessages.Execute(ctx, usecase.SearchMessagesInput{
		ChatID: req.ChatId,
		From:   from,
		To:     to,
		Limit:  limit,
	})
	if err != nil {
		return nil, mapError(err)
	}

	return &pb.SearchMessagesResponse{Messages: toProtoMessages(out.Messages)}, nil
}

func (h *ChatGRPCHandler) DeleteMessage(ctx context.Context, req *pb.DeleteMessageRequest) (*pb.DeleteMessageResponse, error) {
	if _, _, err := h.authenticate(ctx); err != nil {
		return nil, err
	}

	if req.ChatId == "" || req.MessageId == "" {
		return nil, status.Error(codes.InvalidArgument, "chat_id and message_id are required")
	}

	ts := time.Unix(req.Timestamp, 0)

	err := h.deleteMessage.Execute(ctx, usecase.DeleteMessageInput{
		ChatID:    req.ChatId,
		MessageID: req.MessageId,
		Timestamp: ts,
	})
	if err != nil {
		return nil, mapError(err)
	}

	return &pb.DeleteMessageResponse{}, nil
}

func (h *ChatGRPCHandler) GetUserChats(ctx context.Context, req *pb.GetUserChatsRequest) (*pb.GetUserChatsResponse, error) {
	fingerprint, _, err := h.authenticate(ctx)
	if err != nil {
		return nil, err
	}

	limit := int(req.Limit)
	if limit == 0 {
		limit = 100
	}

	out, err := h.getUserChats.Execute(ctx, usecase.GetUserChatsInput{
		UserFingerprint: fingerprint,
		Limit:           limit,
	})
	if err != nil {
		return nil, mapError(err)
	}

	entries := make([]*pb.ChatEntry, len(out.Chats))
	for i, c := range out.Chats {
		entries[i] = &pb.ChatEntry{
			ChatId:        c.ChatID,
			LastMessageAt: c.LastMessageAt.Unix(),
			UnreadCount:   int32(c.UnreadCount),
		}
	}

	return &pb.GetUserChatsResponse{Chats: entries}, nil
}

func toProtoMessages(msgs []*domain.Message) []*pb.MessageEntry {
	entries := make([]*pb.MessageEntry, len(msgs))
	for i, msg := range msgs {
		entries[i] = &pb.MessageEntry{
			ChatId:               msg.ChatID,
			MessageId:            msg.MessageID,
			Timestamp:            msg.Timestamp.Unix(),
			RecipientFingerprint: msg.RecipientFingerprint,
			SealedSenderEnvelope: msg.SealedEnvelope,
			ContentType:          uint32(msg.ContentType),
			TtlSeconds:           int32(msg.TTLSeconds),
		}
	}
	return entries
}

func mapError(err error) error {
	switch {
	case errors.Is(err, usecase.ErrEmptyChatID), errors.Is(err, usecase.ErrEmptyRecipient),
		errors.Is(err, usecase.ErrShortRecipient),
		errors.Is(err, usecase.ErrEmptyEnvelope), errors.Is(err, usecase.ErrEmptyMessageID),
		errors.Is(err, usecase.ErrInvalidLimit), errors.Is(err, usecase.ErrInvalidTimeRange),
		errors.Is(err, usecase.ErrEmptyFingerprint):
		return status.Error(codes.InvalidArgument, err.Error())
	default:
		return status.Error(codes.Internal, "internal error")
	}
}
