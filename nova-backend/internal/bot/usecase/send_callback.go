package usecase

import (
	"context"
	"encoding/json"
	"time"

	"github.com/google/uuid"
	"github.com/nats-io/nats.go/jetstream"

	"github.com/novamsg/backend/internal/bot/domain"
)

type SendCallback struct {
	bots    domain.BotRepository
	convs   domain.ConversationRepository
	updates domain.UpdateRepository
	js      jetstream.JetStream
}

func NewSendCallback(
	bots domain.BotRepository,
	convs domain.ConversationRepository,
	updates domain.UpdateRepository,
	js jetstream.JetStream,
) *SendCallback {
	return &SendCallback{bots: bots, convs: convs, updates: updates, js: js}
}

type SendCallbackInput struct {
	SenderFingerprint string
	BotID             string
	MessageID         string
	CallbackData      string
}

type SendCallbackOutput struct {
	CallbackID string
	Timestamp  time.Time
}

func (uc *SendCallback) Execute(ctx context.Context, in SendCallbackInput) (*SendCallbackOutput, error) {
	if in.BotID == "" {
		return nil, ErrEmptyBotID
	}
	if in.CallbackData == "" {
		return nil, ErrEmptyCallbackData
	}
	if in.MessageID == "" {
		return nil, ErrEmptyMessageID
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
		BotID:        in.BotID,
		SenderFP:     in.SenderFingerprint,
		Content:      in.CallbackData,
		Type:         "callback",
		CallbackData: in.CallbackData,
		MessageID:    in.MessageID,
		CreatedAt:    now,
	}
	if err := uc.updates.Push(ctx, update); err != nil {
		return nil, err
	}

	if uc.js != nil {
		event, _ := json.Marshal(map[string]any{
			"update_id":     update.UpdateID,
			"bot_id":        in.BotID,
			"sender":        in.SenderFingerprint,
			"callback_data": in.CallbackData,
			"message_id":    in.MessageID,
			"timestamp":     now.Unix(),
		})
		uc.js.Publish(ctx, "bot.callbacks."+in.BotID, event)
	}

	return &SendCallbackOutput{
		CallbackID: uuid.NewString(),
		Timestamp:  now,
	}, nil
}
