package usecase

import (
	"context"
	"time"

	"github.com/novamsg/backend/internal/bot/domain"
)

type StartConversation struct {
	bots  domain.BotRepository
	convs domain.ConversationRepository
}

func NewStartConversation(bots domain.BotRepository, convs domain.ConversationRepository) *StartConversation {
	return &StartConversation{bots: bots, convs: convs}
}

type StartConversationInput struct {
	UserFingerprint string
	BotID           string
}

func (uc *StartConversation) Execute(ctx context.Context, in StartConversationInput) error {
	if in.BotID == "" {
		return ErrEmptyBotID
	}

	bot, err := uc.bots.GetByID(ctx, in.BotID)
	if err != nil {
		return err
	}

	if !bot.Active {
		return domain.ErrBotInactive
	}

	return uc.convs.Create(ctx, &domain.Conversation{
		BotID:           in.BotID,
		UserFingerprint: in.UserFingerprint,
		StartedAt:       time.Now(),
	})
}
