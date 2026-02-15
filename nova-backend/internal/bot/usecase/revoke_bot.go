package usecase

import (
	"context"

	"github.com/novamsg/backend/internal/bot/domain"
)

type RevokeBot struct {
	bots domain.BotRepository
}

func NewRevokeBot(bots domain.BotRepository) *RevokeBot {
	return &RevokeBot{bots: bots}
}

type RevokeBotInput struct {
	OwnerID string
	BotID   string
}

func (uc *RevokeBot) Execute(ctx context.Context, in RevokeBotInput) error {
	if in.BotID == "" {
		return ErrEmptyBotID
	}

	bot, err := uc.bots.GetByID(ctx, in.BotID)
	if err != nil {
		return err
	}

	if bot.OwnerID != in.OwnerID {
		return domain.ErrNotOwner
	}

	return uc.bots.Deactivate(ctx, in.BotID)
}
