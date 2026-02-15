package repository

import (
	"context"
	"time"

	"github.com/novamsg/backend/internal/bot/domain"
)

type DualUpdateRepo struct {
	pg *PostgresUpdateRepo
	df *DragonflyUpdateRepo
}

func NewDualUpdateRepo(pg *PostgresUpdateRepo, df *DragonflyUpdateRepo) *DualUpdateRepo {
	return &DualUpdateRepo{pg: pg, df: df}
}

func (r *DualUpdateRepo) Push(ctx context.Context, u *domain.BotUpdate) error {
	if err := r.pg.Push(ctx, u); err != nil {
		return err
	}
	_ = r.df.Push(ctx, u)
	return nil
}

func (r *DualUpdateRepo) Poll(ctx context.Context, botID string, offset int64, limit int) ([]*domain.BotUpdate, error) {
	updates, err := r.df.Poll(ctx, botID, offset, limit)
	if err == nil && len(updates) > 0 {
		return updates, nil
	}
	return r.pg.Poll(ctx, botID, offset, limit)
}

func (r *DualUpdateRepo) Cleanup(ctx context.Context, maxAge time.Duration) (int64, error) {
	return r.pg.Cleanup(ctx, maxAge)
}
