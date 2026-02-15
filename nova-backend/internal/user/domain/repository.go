package domain

import (
	"context"
	"errors"
	"time"
)

var ErrVersionConflict = errors.New("contact version conflict")

type ContactRepository interface {
	Upsert(ctx context.Context, c *Contact) error
	Delete(ctx context.Context, ownerID, fingerprint string) error
	GetAll(ctx context.Context, ownerID string) ([]*Contact, error)
	GetUpdatedSince(ctx context.Context, ownerID string, since time.Time) ([]*Contact, error)
}

type SettingsRepository interface {
	Upsert(ctx context.Context, s *Settings) error
	Get(ctx context.Context, userID string) (*Settings, error)
}
