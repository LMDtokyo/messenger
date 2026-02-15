package repository

import (
	"context"
	"encoding/hex"
	"fmt"
	"time"

	"github.com/redis/go-redis/v9"
)

type DragonflyNullifierStore struct {
	client *redis.Client
}

func NewDragonflyNullifierStore(client *redis.Client) *DragonflyNullifierStore {
	return &DragonflyNullifierStore{client: client}
}

func (s *DragonflyNullifierStore) Exists(ctx context.Context, nullifier []byte) (bool, error) {
	key := nullifierKey(nullifier)
	n, err := s.client.Exists(ctx, key).Result()
	if err != nil {
		return false, err
	}
	return n > 0, nil
}

func (s *DragonflyNullifierStore) Store(ctx context.Context, nullifier []byte, ttl time.Duration) error {
	key := nullifierKey(nullifier)
	return s.client.Set(ctx, key, "1", ttl).Err()
}

func nullifierKey(nullifier []byte) string {
	return fmt.Sprintf("nullifier:%s", hex.EncodeToString(nullifier))
}
