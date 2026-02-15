package usecase

import (
	"context"
	"errors"
	"time"

	"github.com/novamsg/backend/internal/chat/domain"
)

var (
	ErrInvalidLimit = errors.New("limit must be between 1 and 100")
)

type GetHistory struct {
	messages domain.MessageRepository
}

func NewGetHistory(messages domain.MessageRepository) *GetHistory {
	return &GetHistory{messages: messages}
}

type GetHistoryInput struct {
	ChatID string
	Before time.Time
	Limit  int
}

type GetHistoryOutput struct {
	Messages []*domain.Message
}

func (uc *GetHistory) Execute(ctx context.Context, in GetHistoryInput) (*GetHistoryOutput, error) {
	if in.ChatID == "" {
		return nil, ErrEmptyChatID
	}
	if in.Limit <= 0 || in.Limit > 100 {
		return nil, ErrInvalidLimit
	}

	if in.Before.IsZero() {
		in.Before = time.Now()
	}

	msgs, err := uc.messages.GetHistory(ctx, in.ChatID, in.Before, in.Limit)
	if err != nil {
		return nil, err
	}

	return &GetHistoryOutput{Messages: msgs}, nil
}
