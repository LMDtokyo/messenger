package usecase

import (
	"context"
	"crypto/sha256"
	"time"

	"github.com/google/uuid"

	"github.com/novamsg/backend/internal/bot/domain"
)

type SendBotMessage struct {
	bots  domain.BotRepository
	convs domain.ConversationRepository
}

func NewSendBotMessage(bots domain.BotRepository, convs domain.ConversationRepository) *SendBotMessage {
	return &SendBotMessage{bots: bots, convs: convs}
}

type SendBotMessageInput struct {
	BotToken             string
	RecipientFingerprint string
	Content              string
	ContentType          uint32
}

type SendBotMessageOutput struct {
	MessageID string
	Timestamp time.Time
}

func (uc *SendBotMessage) Execute(ctx context.Context, in SendBotMessageInput) (*SendBotMessageOutput, error) {
	if in.BotToken == "" {
		return nil, ErrEmptyToken
	}
	if in.RecipientFingerprint == "" {
		return nil, ErrEmptyRecipient
	}
	if in.Content == "" {
		return nil, ErrEmptyContent
	}

	hash := sha256.Sum256([]byte(in.BotToken))
	bot, err := uc.bots.GetByTokenHash(ctx, hash[:])
	if err != nil {
		return nil, err
	}

	if !bot.Active {
		return nil, domain.ErrBotInactive
	}

	exists, err := uc.convs.Exists(ctx, bot.BotID, in.RecipientFingerprint)
	if err != nil {
		return nil, err
	}
	if !exists {
		return nil, domain.ErrNotConversation
	}

	return &SendBotMessageOutput{
		MessageID: uuid.NewString(),
		Timestamp: time.Now(),
	}, nil
}
