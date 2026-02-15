package usecase

import (
	"context"
	"crypto/sha256"
	"time"

	"github.com/novamsg/backend/internal/bot/domain"
)

type GetUpdates struct {
	bots    domain.BotRepository
	updates domain.UpdateRepository
}

func NewGetUpdates(bots domain.BotRepository, updates domain.UpdateRepository) *GetUpdates {
	return &GetUpdates{bots: bots, updates: updates}
}

type GetUpdatesInput struct {
	BotToken string
	Offset   int64
	Limit    int
	Timeout  int
}

func (uc *GetUpdates) Execute(ctx context.Context, in GetUpdatesInput) ([]*domain.BotUpdate, error) {
	if in.BotToken == "" {
		return nil, ErrEmptyToken
	}

	hash := sha256.Sum256([]byte(in.BotToken))
	bot, err := uc.bots.GetByTokenHash(ctx, hash[:])
	if err != nil {
		return nil, err
	}
	if !bot.Active {
		return nil, domain.ErrBotInactive
	}

	limit := in.Limit
	if limit <= 0 || limit > 100 {
		limit = 100
	}

	timeout := in.Timeout
	if timeout < 0 {
		timeout = 0
	}
	if timeout > 30 {
		timeout = 30
	}

	updates, err := uc.updates.Poll(ctx, bot.BotID, in.Offset, limit)
	if err != nil {
		return nil, err
	}
	if len(updates) > 0 || timeout == 0 {
		return updates, nil
	}

	deadline := time.After(time.Duration(timeout) * time.Second)
	ticker := time.NewTicker(500 * time.Millisecond)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			return nil, ctx.Err()
		case <-deadline:
			return []*domain.BotUpdate{}, nil
		case <-ticker.C:
			updates, err = uc.updates.Poll(ctx, bot.BotID, in.Offset, limit)
			if err != nil {
				return nil, err
			}
			if len(updates) > 0 {
				return updates, nil
			}
		}
	}
}
