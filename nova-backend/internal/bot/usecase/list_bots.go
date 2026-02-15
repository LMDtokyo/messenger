package usecase

import (
	"context"

	"github.com/novamsg/backend/internal/bot/domain"
)

type ListBots struct {
	bots domain.BotRepository
}

func NewListBots(bots domain.BotRepository) *ListBots {
	return &ListBots{bots: bots}
}

type ListBotsOutput struct {
	Bots  []*domain.Bot
	Total int
}

func (uc *ListBots) Execute(ctx context.Context, ownerID string, offset, limit int) (*ListBotsOutput, error) {
	if limit <= 0 || limit > 100 {
		limit = 20
	}
	if offset < 0 {
		offset = 0
	}

	bots, total, err := uc.bots.ListByOwnerPaged(ctx, ownerID, offset, limit)
	if err != nil {
		return nil, err
	}
	return &ListBotsOutput{Bots: bots, Total: total}, nil
}
