package usecase

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"fmt"
	"log/slog"
	"net/http"
	"time"

	"github.com/novamsg/backend/internal/bot/domain"
)

const (
	webhookTimeout   = 5 * time.Second
	maxRetryAttempts = 8
	maxBackoffSec    = 300
)

type DeliverWebhook struct {
	webhooks domain.WebhookRepository
	retries  domain.RetryRepository
	client   *http.Client
}

func NewDeliverWebhook(webhooks domain.WebhookRepository, retries domain.RetryRepository) *DeliverWebhook {
	return &DeliverWebhook{
		webhooks: webhooks,
		retries:  retries,
		client:   &http.Client{Timeout: webhookTimeout},
	}
}

func (uc *DeliverWebhook) Deliver(ctx context.Context, d *domain.WebhookDelivery) error {
	wh, err := uc.webhooks.Get(ctx, d.BotID)
	if err != nil || wh == nil {
		_ = uc.retries.Remove(ctx, d.BotID, d.UpdateID)
		return nil
	}

	reqCtx, cancel := context.WithTimeout(ctx, webhookTimeout)
	defer cancel()

	req, err := http.NewRequestWithContext(reqCtx, http.MethodPost, wh.URL, bytes.NewReader(d.Payload))
	if err != nil {
		return uc.scheduleRetry(ctx, d, err)
	}
	req.Header.Set("Content-Type", "application/json")
	if sig := signPayload(d.Payload, wh.Secret); sig != "" {
		req.Header.Set("X-Nova-Signature", sig)
	}

	resp, err := uc.client.Do(req)
	if err != nil {
		return uc.scheduleRetry(ctx, d, err)
	}
	defer resp.Body.Close()

	if resp.StatusCode >= 200 && resp.StatusCode < 300 {
		_ = uc.retries.Remove(ctx, d.BotID, d.UpdateID)
		return nil
	}
	return uc.scheduleRetry(ctx, d, fmt.Errorf("status %d", resp.StatusCode))
}

func (uc *DeliverWebhook) scheduleRetry(ctx context.Context, d *domain.WebhookDelivery, cause error) error {
	if d.Attempt >= maxRetryAttempts {
		slog.Warn("webhook delivery exhausted",
			"bot_id", d.BotID[:min(8, len(d.BotID))],
			"update_id", d.UpdateID, "err", cause)
		_ = uc.retries.Remove(ctx, d.BotID, d.UpdateID)
		return nil
	}
	backoff := 1 << d.Attempt
	if backoff > maxBackoffSec {
		backoff = maxBackoffSec
	}
	d.Attempt++
	d.NextRetry = time.Now().Unix() + int64(backoff)
	slog.Info("webhook retry scheduled",
		"bot_id", d.BotID[:min(8, len(d.BotID))],
		"attempt", d.Attempt, "backoff_s", backoff)
	return uc.retries.Enqueue(ctx, d)
}

func signPayload(payload []byte, secret string) string {
	if secret == "" {
		return ""
	}
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write(payload)
	return hex.EncodeToString(mac.Sum(nil))
}
