package service

import (
	"context"
	"log/slog"
	"time"

	"github.com/novamsg/backend/internal/bot/domain"
	"github.com/novamsg/backend/internal/bot/usecase"
)

const (
	dispatchInterval = 2 * time.Second
	dispatchBatch    = 20
)

type WebhookDispatcher struct {
	deliver *usecase.DeliverWebhook
	retries domain.RetryRepository
}

func NewWebhookDispatcher(deliver *usecase.DeliverWebhook, retries domain.RetryRepository) *WebhookDispatcher {
	return &WebhookDispatcher{deliver: deliver, retries: retries}
}

func (d *WebhookDispatcher) Run(ctx context.Context) {
	slog.Info("webhook dispatcher started")
	ticker := time.NewTicker(dispatchInterval)
	defer ticker.Stop()

	for {
		select {
		case <-ctx.Done():
			slog.Info("webhook dispatcher stopped")
			return
		case <-ticker.C:
			d.processBatch(ctx)
		}
	}
}

func (d *WebhookDispatcher) processBatch(ctx context.Context) {
	now := time.Now().Unix()
	items, err := d.retries.PollReady(ctx, now, dispatchBatch)
	if err != nil {
		slog.Error("webhook poll failed", "err", err)
		return
	}
	for _, item := range items {
		if err := d.deliver.Deliver(ctx, item); err != nil {
			slog.Error("webhook delivery error",
				"bot_id", item.BotID[:min(8, len(item.BotID))],
				"update_id", item.UpdateID, "err", err)
		}
	}
}
