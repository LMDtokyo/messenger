package service

import (
	"context"
	"log/slog"
	"time"

	"github.com/novamsg/backend/internal/bot/domain"
)

const (
	cleanupInterval = 1 * time.Hour
	cleanupMaxAge   = 24 * time.Hour
)

type UpdateCleaner struct {
	updates domain.UpdateRepository
}

func NewUpdateCleaner(updates domain.UpdateRepository) *UpdateCleaner {
	return &UpdateCleaner{updates: updates}
}

func (c *UpdateCleaner) Run(ctx context.Context) {
	slog.Info("update cleaner started")
	ticker := time.NewTicker(cleanupInterval)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			slog.Info("update cleaner stopped")
			return
		case <-ticker.C:
			c.cleanup(ctx)
		}
	}
}

func (c *UpdateCleaner) cleanup(ctx context.Context) {
	deleted, err := c.updates.Cleanup(ctx, cleanupMaxAge)
	if err != nil {
		slog.Error("update cleanup failed", "err", err)
		return
	}
	if deleted > 0 {
		slog.Info("update cleanup done", "deleted", deleted)
	}
}
