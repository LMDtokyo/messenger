package usecase

import (
	"context"
	"time"

	"github.com/novamsg/backend/internal/chat/domain"
)

type DeleteMessage struct {
	messages domain.MessageRepository
}

func NewDeleteMessage(messages domain.MessageRepository) *DeleteMessage {
	return &DeleteMessage{messages: messages}
}

type DeleteMessageInput struct {
	ChatID    string
	MessageID string
	Timestamp time.Time
}

func (uc *DeleteMessage) Execute(ctx context.Context, in DeleteMessageInput) error {
	if in.ChatID == "" {
		return ErrEmptyChatID
	}
	if in.MessageID == "" {
		return ErrEmptyMessageID
	}

	return uc.messages.Delete(ctx, in.ChatID, in.Timestamp, in.MessageID)
}
