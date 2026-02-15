package domain

import (
	"context"
	"time"
)

type PresenceStore interface {
	Set(ctx context.Context, info *PresenceInfo, ttl time.Duration) error
	Get(ctx context.Context, userID string) (*PresenceInfo, error)
	GetBulk(ctx context.Context, userIDs []string) ([]*PresenceInfo, error)
}
