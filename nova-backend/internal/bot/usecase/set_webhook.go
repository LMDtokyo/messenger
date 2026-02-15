package usecase

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"log/slog"
	"net/url"

	"github.com/novamsg/backend/internal/bot/domain"
)

var ErrWebhookNotHTTPS = errors.New("webhook URL must use HTTPS")

type SetWebhook struct {
	bots     domain.BotRepository
	webhooks domain.WebhookRepository
}

func NewSetWebhook(bots domain.BotRepository, webhooks domain.WebhookRepository) *SetWebhook {
	return &SetWebhook{bots: bots, webhooks: webhooks}
}

type SetWebhookInput struct {
	BotToken string
	URL      string
	Secret   string
}

type SetWebhookOutput struct {
	Secret string
}

func (uc *SetWebhook) Execute(ctx context.Context, in SetWebhookInput) (*SetWebhookOutput, error) {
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

	if in.URL == "" {
		return nil, uc.webhooks.Delete(ctx, bot.BotID)
	}

	parsed, err := url.Parse(in.URL)
	if err != nil || parsed.Scheme != "https" {
		return nil, ErrWebhookNotHTTPS
	}

	secret := in.Secret
	if secret == "" {
		raw := make([]byte, 32)
		if _, err := rand.Read(raw); err != nil {
			return nil, err
		}
		secret = hex.EncodeToString(raw)
	}

	err = uc.webhooks.Set(ctx, &domain.Webhook{
		BotID:  bot.BotID,
		URL:    in.URL,
		Secret: secret,
	})
	if err != nil {
		return nil, err
	}

	slog.Info("webhook set", "bot_id", bot.BotID[:min(8, len(bot.BotID))], "host", parsed.Host)
	return &SetWebhookOutput{Secret: secret}, nil
}
