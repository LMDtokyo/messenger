package usecase

import (
	"context"
	"errors"
	"log/slog"

	"github.com/novamsg/backend/internal/keyservice/domain"
)

var (
	ErrInvalidBotID     = errors.New("bot_id is required")
	ErrInvalidPublicKey = errors.New("public_key must be 32 bytes (Ed25519)")
)

type RegisterBotKeyInput struct {
	BotID     string
	PublicKey []byte
}

type RegisterBotKey struct {
	botKeys domain.BotKeyRepository
}

func NewRegisterBotKey(botKeys domain.BotKeyRepository) *RegisterBotKey {
	return &RegisterBotKey{botKeys: botKeys}
}

func (uc *RegisterBotKey) Execute(ctx context.Context, in RegisterBotKeyInput) error {
	if in.BotID == "" {
		return ErrInvalidBotID
	}
	if len(in.PublicKey) != 32 {
		return ErrInvalidPublicKey
	}

	err := uc.botKeys.Store(ctx, &domain.BotKey{
		BotID:     in.BotID,
		PublicKey: in.PublicKey,
	})
	if err != nil {
		return err
	}

	slog.Info("bot key registered", "bot_id", in.BotID[:min(8, len(in.BotID))])
	return nil
}
