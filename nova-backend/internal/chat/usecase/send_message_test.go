package usecase

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"strings"
	"testing"

	"github.com/novamsg/backend/internal/chat/domain"
)

const testFP = "aeea4bac0b966ace71849a55f890bd0b09c2b802289f0be98c4939e1e1dca74e"

func TestSendMessage_HappyPath(t *testing.T) {
	var insertedMsg *domain.Message
	var publishedSubj string
	var publishedData []byte

	repo := &mockMessageRepo{
		insertFn: func(_ context.Context, msg *domain.Message) error {
			insertedMsg = msg
			return nil
		},
	}
	pub := &mockPublisher{
		publishFn: func(subj string, data []byte) error {
			publishedSubj = subj
			publishedData = data
			return nil
		},
	}

	uc := NewSendMessage(repo, pub)
	envelope := []byte("sealed-envelope-data")

	out, err := uc.Execute(context.Background(), SendMessageInput{
		ChatID:               "550e8400-e29b-41d4-a716-446655440000",
		RecipientFingerprint: testFP,
		SealedEnvelope:       envelope,
		ContentType:          1,
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if out.MessageID == "" {
		t.Error("expected message ID")
	}
	if out.Timestamp.IsZero() {
		t.Error("expected non-zero timestamp")
	}
	if insertedMsg == nil {
		t.Fatal("expected insert to be called")
	}
	if !bytes.Equal(insertedMsg.SealedEnvelope, envelope) {
		t.Error("sealed envelope mismatch")
	}
	if publishedSubj != "chat.messages."+testFP {
		t.Errorf("NATS subject = %q, want %q", publishedSubj, "chat.messages."+testFP)
	}
	if len(publishedData) == 0 {
		t.Error("expected NATS data")
	}
}

func TestSendMessage_EmptyChatID(t *testing.T) {
	uc := NewSendMessage(&mockMessageRepo{}, &mockPublisher{})

	_, err := uc.Execute(context.Background(), SendMessageInput{
		RecipientFingerprint: testFP,
		SealedEnvelope:       []byte("data"),
	})
	if !errors.Is(err, ErrEmptyChatID) {
		t.Errorf("err = %v, want ErrEmptyChatID", err)
	}
}

func TestSendMessage_EmptyRecipient(t *testing.T) {
	uc := NewSendMessage(&mockMessageRepo{}, &mockPublisher{})

	_, err := uc.Execute(context.Background(), SendMessageInput{
		ChatID:         "chat-1",
		SealedEnvelope: []byte("data"),
	})
	if !errors.Is(err, ErrEmptyRecipient) {
		t.Errorf("err = %v, want ErrEmptyRecipient", err)
	}
}

func TestSendMessage_ShortRecipient(t *testing.T) {
	uc := NewSendMessage(&mockMessageRepo{}, &mockPublisher{})

	_, err := uc.Execute(context.Background(), SendMessageInput{
		ChatID:               "chat-1",
		RecipientFingerprint: "abc123",
		SealedEnvelope:       []byte("data"),
	})
	if !errors.Is(err, ErrShortRecipient) {
		t.Errorf("err = %v, want ErrShortRecipient", err)
	}
}

func TestSendMessage_EmptyEnvelope(t *testing.T) {
	uc := NewSendMessage(&mockMessageRepo{}, &mockPublisher{})

	_, err := uc.Execute(context.Background(), SendMessageInput{
		ChatID:               "chat-1",
		RecipientFingerprint: testFP,
	})
	if !errors.Is(err, ErrEmptyEnvelope) {
		t.Errorf("err = %v, want ErrEmptyEnvelope", err)
	}
}

func TestSendMessage_InsertFails(t *testing.T) {
	repoErr := errors.New("scylla timeout")
	repo := &mockMessageRepo{
		insertFn: func(_ context.Context, _ *domain.Message) error { return repoErr },
	}

	uc := NewSendMessage(repo, &mockPublisher{})

	_, err := uc.Execute(context.Background(), SendMessageInput{
		ChatID:               "chat-1",
		RecipientFingerprint: testFP,
		SealedEnvelope:       []byte("data"),
	})
	if !errors.Is(err, repoErr) {
		t.Errorf("err = %v, want %v", err, repoErr)
	}
}

func TestSendMessage_VerifyNATSSubject(t *testing.T) {
	var subjects []string
	pub := &mockPublisher{
		publishFn: func(subj string, _ []byte) error {
			subjects = append(subjects, subj)
			return nil
		},
	}
	uc := NewSendMessage(&mockMessageRepo{}, pub)

	fingerprints := []string{
		"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
		"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
		"cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc",
	}
	for _, fp := range fingerprints {
		uc.Execute(context.Background(), SendMessageInput{
			ChatID:               "chat-1",
			RecipientFingerprint: fp,
			SealedEnvelope:       []byte("data"),
		})
	}

	for i, fp := range fingerprints {
		expected := "chat.messages." + fp
		if subjects[i] != expected {
			t.Errorf("subject[%d] = %q, want %q", i, subjects[i], expected)
		}
	}
}

func TestSendMessage_SealedEnvelopeIntegrity(t *testing.T) {
	var capturedEnvelope []byte
	var natsEnvelope []byte
	repo := &mockMessageRepo{
		insertFn: func(_ context.Context, msg *domain.Message) error {
			capturedEnvelope = msg.SealedEnvelope
			return nil
		},
	}
	pub := &mockPublisher{
		publishFn: func(_ string, data []byte) error {
			natsEnvelope = data
			return nil
		},
	}

	uc := NewSendMessage(repo, pub)
	original := make([]byte, 1024)
	for i := range original {
		original[i] = byte(i % 256)
	}

	uc.Execute(context.Background(), SendMessageInput{
		ChatID:               "chat-1",
		RecipientFingerprint: testFP,
		SealedEnvelope:       original,
	})

	if !bytes.Equal(capturedEnvelope, original) {
		t.Error("ScyllaDB insert: envelope bytes do not match original")
	}

	var event struct {
		Envelope []byte `json:"env"`
	}
	json.Unmarshal(natsEnvelope, &event)
	if !bytes.Equal(event.Envelope, original) {
		t.Error("NATS publish: envelope bytes do not match original")
	}

	if strings.Contains(string(natsEnvelope), "plaintext") {
		t.Error("NATS event should not contain plaintext")
	}
}
