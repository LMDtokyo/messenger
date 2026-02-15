package usecase

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"github.com/gocql/gocql"

	"github.com/novamsg/backend/internal/chat/domain"
)

const minFingerprintLen = 32

var (
	ErrEmptyChatID         = errors.New("chat_id is required")
	ErrEmptyRecipient      = errors.New("recipient_fingerprint is required")
	ErrShortRecipient      = errors.New("recipient_fingerprint is too short, full fingerprint required")
	ErrEmptyEnvelope       = errors.New("sealed_sender_envelope is required")
)

type Publisher interface {
	Publish(subj string, data []byte) error
}

type SendMessage struct {
	messages domain.MessageRepository
	pub      Publisher
}

func NewSendMessage(messages domain.MessageRepository, pub Publisher) *SendMessage {
	return &SendMessage{messages: messages, pub: pub}
}

type SendMessageInput struct {
	ChatID               string
	RecipientFingerprint string
	SealedEnvelope       []byte
	ContentType          uint8
	TTLSeconds           int
}

type SendMessageOutput struct {
	MessageID string
	Timestamp time.Time
}

func (uc *SendMessage) Execute(ctx context.Context, in SendMessageInput) (*SendMessageOutput, error) {
	if in.ChatID == "" {
		return nil, ErrEmptyChatID
	}
	if in.RecipientFingerprint == "" {
		return nil, ErrEmptyRecipient
	}
	if len(in.RecipientFingerprint) < minFingerprintLen {
		return nil, fmt.Errorf("%w: got %d chars", ErrShortRecipient, len(in.RecipientFingerprint))
	}
	if len(in.SealedEnvelope) == 0 {
		return nil, ErrEmptyEnvelope
	}

	msgID := gocql.TimeUUID()
	now := time.Now()

	msg := &domain.Message{
		ChatID:               in.ChatID,
		MessageID:            msgID.String(),
		Timestamp:            now,
		RecipientFingerprint: in.RecipientFingerprint,
		SealedEnvelope:       in.SealedEnvelope,
		ContentType:          in.ContentType,
		TTLSeconds:           in.TTLSeconds,
	}

	if err := uc.messages.Insert(ctx, msg); err != nil {
		return nil, err
	}

	_ = uc.messages.IncrementUnread(ctx, in.RecipientFingerprint, in.ChatID)

	event, _ := json.Marshal(messageEvent{
		ChatID:    in.ChatID,
		MessageID: msgID.String(),
		Timestamp: now.Unix(),
		Envelope:  in.SealedEnvelope,
	})
	_ = uc.pub.Publish("chat.messages."+in.RecipientFingerprint, event)

	return &SendMessageOutput{
		MessageID: msgID.String(),
		Timestamp: now,
	}, nil
}

type messageEvent struct {
	ChatID    string `json:"chat_id"`
	MessageID string `json:"message_id"`
	Timestamp int64  `json:"ts"`
	Envelope  []byte `json:"env"`
}
