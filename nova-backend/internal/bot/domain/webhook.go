package domain

import "context"

type Webhook struct {
	BotID  string
	URL    string
	Secret string
}

type WebhookDelivery struct {
	BotID     string
	UpdateID  int64
	Payload   []byte
	Attempt   int
	NextRetry int64
}

type WebhookRepository interface {
	Set(ctx context.Context, w *Webhook) error
	Get(ctx context.Context, botID string) (*Webhook, error)
	Delete(ctx context.Context, botID string) error
}

type RetryRepository interface {
	Enqueue(ctx context.Context, d *WebhookDelivery) error
	PollReady(ctx context.Context, now int64, limit int) ([]*WebhookDelivery, error)
	Remove(ctx context.Context, botID string, updateID int64) error
}
