package domain

import (
	"context"
	"time"
)

type MessageRepository interface {
	Insert(ctx context.Context, msg *Message) error
	GetHistory(ctx context.Context, chatID string, before time.Time, limit int) ([]*Message, error)
	SearchByRange(ctx context.Context, chatID string, from, to time.Time, limit int) ([]*Message, error)
	Delete(ctx context.Context, chatID string, timestamp time.Time, messageID string) error
	UpdateDeliveryStatus(ctx context.Context, ds *DeliveryStatus) error
	IncrementUnread(ctx context.Context, userFingerprint, chatID string) error
	GetUserChats(ctx context.Context, userFingerprint string, limit int) ([]*UserChat, error)
}
