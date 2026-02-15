package usecase

import (
	"context"
	"time"

	"github.com/novamsg/backend/internal/chat/domain"
)

type mockMessageRepo struct {
	insertFn      func(ctx context.Context, msg *domain.Message) error
	historyFn     func(ctx context.Context, chatID string, before time.Time, limit int) ([]*domain.Message, error)
	searchFn      func(ctx context.Context, chatID string, from, to time.Time, limit int) ([]*domain.Message, error)
	deleteFn      func(ctx context.Context, chatID string, timestamp time.Time, messageID string) error
	statusFn      func(ctx context.Context, ds *domain.DeliveryStatus) error
	incrementFn   func(ctx context.Context, fp, chatID string) error
}

func (m *mockMessageRepo) Insert(ctx context.Context, msg *domain.Message) error {
	if m.insertFn != nil {
		return m.insertFn(ctx, msg)
	}
	return nil
}

func (m *mockMessageRepo) GetHistory(ctx context.Context, chatID string, before time.Time, limit int) ([]*domain.Message, error) {
	if m.historyFn != nil {
		return m.historyFn(ctx, chatID, before, limit)
	}
	return nil, nil
}

func (m *mockMessageRepo) SearchByRange(ctx context.Context, chatID string, from, to time.Time, limit int) ([]*domain.Message, error) {
	if m.searchFn != nil {
		return m.searchFn(ctx, chatID, from, to, limit)
	}
	return nil, nil
}

func (m *mockMessageRepo) Delete(ctx context.Context, chatID string, timestamp time.Time, messageID string) error {
	if m.deleteFn != nil {
		return m.deleteFn(ctx, chatID, timestamp, messageID)
	}
	return nil
}

func (m *mockMessageRepo) UpdateDeliveryStatus(ctx context.Context, ds *domain.DeliveryStatus) error {
	if m.statusFn != nil {
		return m.statusFn(ctx, ds)
	}
	return nil
}

func (m *mockMessageRepo) IncrementUnread(ctx context.Context, fp, chatID string) error {
	if m.incrementFn != nil {
		return m.incrementFn(ctx, fp, chatID)
	}
	return nil
}

func (m *mockMessageRepo) GetUserChats(_ context.Context, _ string, _ int) ([]*domain.UserChat, error) {
	return nil, nil
}

type mockPublisher struct {
	publishFn func(subj string, data []byte) error
}

func (m *mockPublisher) Publish(subj string, data []byte) error {
	if m.publishFn != nil {
		return m.publishFn(subj, data)
	}
	return nil
}
