package domain

import (
	"context"
	"time"
)

type BotUpdate struct {
	UpdateID     int64
	BotID        string
	SenderFP     string
	Content      string
	Type         string // "message" or "callback"
	CallbackData string
	MessageID    string
	CreatedAt    time.Time
}

type UpdateRepository interface {
	Push(ctx context.Context, u *BotUpdate) error
	Poll(ctx context.Context, botID string, offset int64, limit int) ([]*BotUpdate, error)
	Cleanup(ctx context.Context, maxAge time.Duration) (int64, error)
}
