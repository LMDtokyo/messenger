package usecase

import (
	"context"
	"errors"
	"time"

	"github.com/novamsg/backend/internal/chat/domain"
)

var ErrInvalidTimeRange = errors.New("from_timestamp must be before to_timestamp")

type SearchMessages struct {
	messages domain.MessageRepository
}

func NewSearchMessages(messages domain.MessageRepository) *SearchMessages {
	return &SearchMessages{messages: messages}
}

type SearchMessagesInput struct {
	ChatID string
	From   time.Time
	To     time.Time
	Limit  int
}

type SearchMessagesOutput struct {
	Messages []*domain.Message
}

func (uc *SearchMessages) Execute(ctx context.Context, in SearchMessagesInput) (*SearchMessagesOutput, error) {
	if in.ChatID == "" {
		return nil, ErrEmptyChatID
	}
	if in.Limit <= 0 || in.Limit > 100 {
		return nil, ErrInvalidLimit
	}
	if !in.From.Before(in.To) {
		return nil, ErrInvalidTimeRange
	}

	msgs, err := uc.messages.SearchByRange(ctx, in.ChatID, in.From, in.To, in.Limit)
	if err != nil {
		return nil, err
	}

	return &SearchMessagesOutput{Messages: msgs}, nil
}
