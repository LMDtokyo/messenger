package usecase

import (
	"context"

	"github.com/novamsg/backend/internal/bot/domain"
)

type GetBot struct {
	bots domain.BotRepository
}

func NewGetBot(bots domain.BotRepository) *GetBot {
	return &GetBot{bots: bots}
}

func (uc *GetBot) Execute(ctx context.Context, botID string) (*domain.Bot, error) {
	if botID == "" {
		return nil, ErrEmptyBotID
	}
	return uc.bots.GetByID(ctx, botID)
}
