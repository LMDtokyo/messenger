package domain

import (
	"context"
	"errors"
)

var (
	ErrBotNotFound     = errors.New("bot not found")
	ErrBotInactive     = errors.New("bot is inactive")
	ErrNotConversation = errors.New("user has not started conversation with bot")
	ErrAlreadyStarted  = errors.New("conversation already started")
	ErrNotOwner        = errors.New("not bot owner")
)

type BotRepository interface {
	Create(ctx context.Context, b *Bot) error
	GetByID(ctx context.Context, botID string) (*Bot, error)
	GetByTokenHash(ctx context.Context, hash []byte) (*Bot, error)
	ListByOwner(ctx context.Context, ownerID string) ([]*Bot, error)
	ListByOwnerPaged(ctx context.Context, ownerID string, offset, limit int) ([]*Bot, int, error)
	Deactivate(ctx context.Context, botID string) error
}

type ConversationRepository interface {
	Create(ctx context.Context, c *Conversation) error
	Exists(ctx context.Context, botID, userFingerprint string) (bool, error)
}
