package domain

import (
	"context"
	"time"
)

type NullifierStore interface {
	Exists(ctx context.Context, nullifier []byte) (bool, error)
	Store(ctx context.Context, nullifier []byte, ttl time.Duration) error
}
