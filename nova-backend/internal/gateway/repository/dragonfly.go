package repository

import (
	"context"
	"encoding/json"
	"fmt"
	"time"

	"github.com/redis/go-redis/v9"

	"github.com/novamsg/backend/internal/gateway/domain"
)

const sessionTTL = 5 * time.Minute

type DragonflySessionRegistry struct {
	client *redis.Client
}

func NewDragonflySessionRegistry(client *redis.Client) *DragonflySessionRegistry {
	return &DragonflySessionRegistry{client: client}
}

func (r *DragonflySessionRegistry) Register(ctx context.Context, userID string, session *domain.ActiveSession) error {
	key := sessionKey(userID)
	data, err := json.Marshal(session)
	if err != nil {
		return err
	}

	pipe := r.client.Pipeline()
	pipe.HSet(ctx, key, session.DeviceID, data)
	pipe.Expire(ctx, key, sessionTTL)
	_, err = pipe.Exec(ctx)
	return err
}

func (r *DragonflySessionRegistry) Unregister(ctx context.Context, userID, deviceID string) error {
	return r.client.HDel(ctx, sessionKey(userID), deviceID).Err()
}

func (r *DragonflySessionRegistry) GetSessions(ctx context.Context, userID string) ([]*domain.ActiveSession, error) {
	vals, err := r.client.HGetAll(ctx, sessionKey(userID)).Result()
	if err != nil {
		return nil, err
	}

	sessions := make([]*domain.ActiveSession, 0, len(vals))
	for _, raw := range vals {
		var s domain.ActiveSession
		if err := json.Unmarshal([]byte(raw), &s); err != nil {
			continue
		}
		sessions = append(sessions, &s)
	}
	return sessions, nil
}

func sessionKey(userID string) string {
	return fmt.Sprintf("gateway:session:%s", userID)
}
