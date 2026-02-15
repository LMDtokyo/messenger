package usecase

import (
	"context"
	"encoding/json"
	"log/slog"
	"time"

	"github.com/google/uuid"

	"github.com/novamsg/backend/internal/bot/domain"
)

type SendUserToBot struct {
	bots       domain.BotRepository
	convs      domain.ConversationRepository
	updates    domain.UpdateRepository
	novafather *NovaFather
	webhooks   domain.WebhookRepository
	retries    domain.RetryRepository
}

func NewSendUserToBot(
	bots domain.BotRepository,
	convs domain.ConversationRepository,
	updates domain.UpdateRepository,
	novafather *NovaFather,
	webhooks domain.WebhookRepository,
	retries domain.RetryRepository,
) *SendUserToBot {
	return &SendUserToBot{
		bots: bots, convs: convs, updates: updates,
		novafather: novafather, webhooks: webhooks, retries: retries,
	}
}

type SendUserToBotInput struct {
	SenderFingerprint string
	BotID             string
	Content           string
}

type SendUserToBotOutput struct {
	MessageID string
	Timestamp time.Time
	BotReply  *NovaFatherOutput
}

func (uc *SendUserToBot) Execute(ctx context.Context, in SendUserToBotInput) (*SendUserToBotOutput, error) {
	if in.BotID == "" {
		return nil, ErrEmptyBotID
	}
	if in.Content == "" {
		return nil, ErrEmptyContent
	}

	bot, err := uc.bots.GetByID(ctx, in.BotID)
	if err != nil {
		return nil, err
	}
	if !bot.Active {
		return nil, domain.ErrBotInactive
	}

	exists, err := uc.convs.Exists(ctx, in.BotID, in.SenderFingerprint)
	if err != nil {
		return nil, err
	}
	if !exists {
		return nil, domain.ErrNotConversation
	}

	now := time.Now()
	update := &domain.BotUpdate{
		BotID:     in.BotID,
		SenderFP:  in.SenderFingerprint,
		Content:   in.Content,
		CreatedAt: now,
	}
	if err := uc.updates.Push(ctx, update); err != nil {
		return nil, err
	}

	if !domain.IsNovaFather(in.BotID) {
		go uc.enqueueWebhook(context.Background(), update)
	}

	slog.Info("user message to bot",
		"bot_id", in.BotID[:min(8, len(in.BotID))],
		"sender", in.SenderFingerprint[:min(8, len(in.SenderFingerprint))],
	)

	out := &SendUserToBotOutput{
		MessageID: uuid.NewString(),
		Timestamp: now,
	}

	if domain.IsNovaFather(in.BotID) && uc.novafather != nil {
		reply, err := uc.novafather.HandleCommand(ctx, in.SenderFingerprint, in.Content)
		if err != nil {
			return nil, err
		}
		out.BotReply = reply
	}

	return out, nil
}

func (uc *SendUserToBot) enqueueWebhook(ctx context.Context, u *domain.BotUpdate) {
	if uc.webhooks == nil || uc.retries == nil {
		return
	}
	wh, err := uc.webhooks.Get(ctx, u.BotID)
	if err != nil || wh == nil {
		return
	}
	payload, _ := json.Marshal(map[string]any{
		"update_id":          u.UpdateID,
		"bot_id":             u.BotID,
		"sender_fingerprint": u.SenderFP,
		"content":            u.Content,
		"timestamp":          u.CreatedAt.Unix(),
	})
	_ = uc.retries.Enqueue(ctx, &domain.WebhookDelivery{
		BotID: u.BotID, UpdateID: u.UpdateID,
		Payload: payload, NextRetry: time.Now().Unix(),
	})
}
