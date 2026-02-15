package usecase

import (
	"context"
	"encoding/json"
	"errors"
	"time"

	"github.com/novamsg/backend/internal/chat/domain"
)

var ErrEmptyMessageID = errors.New("message_id is required")

type AckMessage struct {
	messages domain.MessageRepository
	pub      Publisher
}

func NewAckMessage(messages domain.MessageRepository, pub Publisher) *AckMessage {
	return &AckMessage{messages: messages, pub: pub}
}

type AckMessageInput struct {
	ChatID               string
	MessageID            string
	RecipientFingerprint string
	SenderFingerprint    string
	Status               uint8
}

type receiptEvent struct {
	Type      string `json:"type"`
	ChatID    string `json:"chat_id"`
	MessageID string `json:"message_id"`
	Status    uint8  `json:"status"`
}

func (uc *AckMessage) Execute(ctx context.Context, in AckMessageInput) error {
	if in.ChatID == "" {
		return ErrEmptyChatID
	}
	if in.MessageID == "" {
		return ErrEmptyMessageID
	}
	if in.RecipientFingerprint == "" {
		return ErrEmptyRecipient
	}

	ds := &domain.DeliveryStatus{
		ChatID:               in.ChatID,
		MessageID:            in.MessageID,
		RecipientFingerprint: in.RecipientFingerprint,
		Status:               in.Status,
		UpdatedAt:            time.Now(),
	}
	_ = uc.messages.UpdateDeliveryStatus(ctx, ds)

	if in.SenderFingerprint != "" {
		evt, _ := json.Marshal(receiptEvent{
			Type:      "receipt",
			ChatID:    in.RecipientFingerprint,
			MessageID: in.MessageID,
			Status:    in.Status,
		})
		subj := "chat.messages." + in.SenderFingerprint
		uc.pub.Publish(subj, evt)
	}

	return nil
}
