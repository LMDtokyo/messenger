package domain

import (
	"context"
	"time"
)

type BotKey struct {
	BotID     string
	PublicKey []byte
	CreatedAt time.Time
}

type BotKeyRepository interface {
	Store(ctx context.Context, key *BotKey) error
	GetByBotID(ctx context.Context, botID string) (*BotKey, error)
	Delete(ctx context.Context, botID string) error
}
