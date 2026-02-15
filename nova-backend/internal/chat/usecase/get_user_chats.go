package usecase

import (
	"context"
	"errors"

	"github.com/novamsg/backend/internal/chat/domain"
)

var ErrEmptyFingerprint = errors.New("user fingerprint is required")

type GetUserChats struct {
	messages domain.MessageRepository
}

func NewGetUserChats(messages domain.MessageRepository) *GetUserChats {
	return &GetUserChats{messages: messages}
}

type GetUserChatsInput struct {
	UserFingerprint string
	Limit           int
}

type GetUserChatsOutput struct {
	Chats []*domain.UserChat
}

func (uc *GetUserChats) Execute(ctx context.Context, in GetUserChatsInput) (*GetUserChatsOutput, error) {
	if in.UserFingerprint == "" {
		return nil, ErrEmptyFingerprint
	}
	if in.Limit <= 0 || in.Limit > 500 {
		in.Limit = 100
	}

	chats, err := uc.messages.GetUserChats(ctx, in.UserFingerprint, in.Limit)
	if err != nil {
		return nil, err
	}

	return &GetUserChatsOutput{Chats: chats}, nil
}
