package repository

import (
	"context"
	"fmt"
	"strconv"
	"time"

	"github.com/redis/go-redis/v9"

	"github.com/novamsg/backend/internal/presence/domain"
)

type DragonflyPresenceStore struct {
	client *redis.Client
}

func NewDragonflyPresenceStore(client *redis.Client) *DragonflyPresenceStore {
	return &DragonflyPresenceStore{client: client}
}

func (s *DragonflyPresenceStore) Set(ctx context.Context, info *domain.PresenceInfo, ttl time.Duration) error {
	key := presenceKey(info.UserID)
	online := "0"
	if info.Online {
		online = "1"
	}

	pipe := s.client.Pipeline()
	pipe.HSet(ctx, key, map[string]any{
		"online":     online,
		"last_seen":  info.LastSeen.Unix(),
		"gateway_id": info.GatewayID,
	})
	if ttl > 0 {
		pipe.Expire(ctx, key, ttl)
	}
	_, err := pipe.Exec(ctx)
	return err
}

func (s *DragonflyPresenceStore) Get(ctx context.Context, userID string) (*domain.PresenceInfo, error) {
	key := presenceKey(userID)
	vals, err := s.client.HGetAll(ctx, key).Result()
	if err != nil {
		return nil, err
	}
	if len(vals) == 0 {
		return nil, nil
	}
	return parsePresence(userID, vals), nil
}

func (s *DragonflyPresenceStore) GetBulk(ctx context.Context, userIDs []string) ([]*domain.PresenceInfo, error) {
	pipe := s.client.Pipeline()
	cmds := make([]*redis.MapStringStringCmd, len(userIDs))
	for i, uid := range userIDs {
		cmds[i] = pipe.HGetAll(ctx, presenceKey(uid))
	}
	_, err := pipe.Exec(ctx)
	if err != nil {
		return nil, err
	}

	infos := make([]*domain.PresenceInfo, len(userIDs))
	for i, cmd := range cmds {
		vals, _ := cmd.Result()
		if len(vals) == 0 {
			infos[i] = &domain.PresenceInfo{UserID: userIDs[i]}
			continue
		}
		infos[i] = parsePresence(userIDs[i], vals)
	}
	return infos, nil
}

func parsePresence(userID string, vals map[string]string) *domain.PresenceInfo {
	online := vals["online"] == "1"
	lastSeen, _ := strconv.ParseInt(vals["last_seen"], 10, 64)
	return &domain.PresenceInfo{
		UserID:    userID,
		Online:    online,
		LastSeen:  time.Unix(lastSeen, 0),
		GatewayID: vals["gateway_id"],
	}
}

func presenceKey(userID string) string {
	return fmt.Sprintf("presence:%s", userID)
}
