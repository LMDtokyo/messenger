package usecase

import (
	"context"
	"errors"
	"testing"
	"time"

	"github.com/novamsg/backend/internal/chat/domain"
)

func TestGetHistory_HappyPath(t *testing.T) {
	msgs := []*domain.Message{
		{ChatID: "c1", MessageID: "m1", SealedEnvelope: []byte("env1")},
		{ChatID: "c1", MessageID: "m2", SealedEnvelope: []byte("env2")},
		{ChatID: "c1", MessageID: "m3", SealedEnvelope: []byte("env3")},
	}
	repo := &mockMessageRepo{
		historyFn: func(_ context.Context, _ string, _ time.Time, _ int) ([]*domain.Message, error) {
			return msgs, nil
		},
	}

	uc := NewGetHistory(repo)
	out, err := uc.Execute(context.Background(), GetHistoryInput{
		ChatID: "c1",
		Limit:  50,
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if len(out.Messages) != 3 {
		t.Errorf("got %d messages, want 3", len(out.Messages))
	}
}

func TestGetHistory_EmptyChatID(t *testing.T) {
	uc := NewGetHistory(&mockMessageRepo{})

	_, err := uc.Execute(context.Background(), GetHistoryInput{Limit: 10})
	if !errors.Is(err, ErrEmptyChatID) {
		t.Errorf("err = %v, want ErrEmptyChatID", err)
	}
}

func TestGetHistory_InvalidLimit_Zero(t *testing.T) {
	uc := NewGetHistory(&mockMessageRepo{})

	_, err := uc.Execute(context.Background(), GetHistoryInput{ChatID: "c1", Limit: 0})
	if !errors.Is(err, ErrInvalidLimit) {
		t.Errorf("err = %v, want ErrInvalidLimit", err)
	}
}

func TestGetHistory_InvalidLimit_Over100(t *testing.T) {
	uc := NewGetHistory(&mockMessageRepo{})

	_, err := uc.Execute(context.Background(), GetHistoryInput{ChatID: "c1", Limit: 101})
	if !errors.Is(err, ErrInvalidLimit) {
		t.Errorf("err = %v, want ErrInvalidLimit", err)
	}
}

func TestGetHistory_DefaultBefore(t *testing.T) {
	var capturedBefore time.Time
	repo := &mockMessageRepo{
		historyFn: func(_ context.Context, _ string, before time.Time, _ int) ([]*domain.Message, error) {
			capturedBefore = before
			return nil, nil
		},
	}

	uc := NewGetHistory(repo)
	now := time.Now()
	uc.Execute(context.Background(), GetHistoryInput{ChatID: "c1", Limit: 10})

	if capturedBefore.Before(now.Add(-2 * time.Second)) {
		t.Error("expected 'before' to default to approximately now")
	}
}

func TestGetHistory_RepoError(t *testing.T) {
	repoErr := errors.New("scylla unavailable")
	repo := &mockMessageRepo{
		historyFn: func(_ context.Context, _ string, _ time.Time, _ int) ([]*domain.Message, error) {
			return nil, repoErr
		},
	}

	uc := NewGetHistory(repo)
	_, err := uc.Execute(context.Background(), GetHistoryInput{ChatID: "c1", Limit: 10})
	if !errors.Is(err, repoErr) {
		t.Errorf("err = %v, want %v", err, repoErr)
	}
}
