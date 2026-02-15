package repository

import (
	"context"
	"encoding/json"
	"time"

	"github.com/redis/go-redis/v9"

	"github.com/novamsg/backend/internal/bot/domain"
)

const (
	updateKeyPrefix = "bot:updates:"
	updateTTL       = 24 * time.Hour
	lastPollPrefix  = "bot:lastpoll:"
	lastPollTTL     = 48 * time.Hour
)

type DragonflyUpdateRepo struct {
	rdb *redis.Client
}

func NewDragonflyUpdateRepo(rdb *redis.Client) *DragonflyUpdateRepo {
	return &DragonflyUpdateRepo{rdb: rdb}
}

func (r *DragonflyUpdateRepo) key(botID string) string {
	return updateKeyPrefix + botID
}

type updateJSON struct {
	UpdateID     int64  `json:"u"`
	BotID        string `json:"b"`
	SenderFP     string `json:"s"`
	Content      string `json:"c"`
	CreatedAt    int64  `json:"t"`
	Type         string `json:"tp,omitempty"`
	CallbackData string `json:"cd,omitempty"`
	MessageID    string `json:"mi,omitempty"`
}

func (r *DragonflyUpdateRepo) Push(ctx context.Context, u *domain.BotUpdate) error {
	data, err := json.Marshal(updateJSON{
		UpdateID:     u.UpdateID,
		BotID:        u.BotID,
		SenderFP:     u.SenderFP,
		Content:      u.Content,
		CreatedAt:    u.CreatedAt.UnixMilli(),
		Type:         u.Type,
		CallbackData: u.CallbackData,
		MessageID:    u.MessageID,
	})
	if err != nil {
		return err
	}

	key := r.key(u.BotID)
	pipe := r.rdb.Pipeline()
	pipe.RPush(ctx, key, data)
	pipe.Expire(ctx, key, updateTTL)
	_, err = pipe.Exec(ctx)
	return err
}

func (r *DragonflyUpdateRepo) Poll(ctx context.Context, botID string, offset int64, limit int) ([]*domain.BotUpdate, error) {
	vals, err := r.rdb.LRange(ctx, r.key(botID), 0, int64(limit*2)).Result()
	if err != nil {
		return nil, err
	}

	r.rdb.Set(ctx, lastPollPrefix+botID, time.Now().UnixMilli(), lastPollTTL)

	var updates []*domain.BotUpdate
	for _, v := range vals {
		var j updateJSON
		if err := json.Unmarshal([]byte(v), &j); err != nil {
			continue
		}
		if j.UpdateID <= offset {
			continue
		}
		updates = append(updates, &domain.BotUpdate{
			UpdateID:     j.UpdateID,
			BotID:        j.BotID,
			SenderFP:     j.SenderFP,
			Content:      j.Content,
			Type:         j.Type,
			CallbackData: j.CallbackData,
			MessageID:    j.MessageID,
			CreatedAt:    time.UnixMilli(j.CreatedAt),
		})
		if len(updates) >= limit {
			break
		}
	}
	return updates, nil
}

func (r *DragonflyUpdateRepo) Cleanup(ctx context.Context, maxAge time.Duration) (int64, error) {
	threshold := time.Now().Add(-maxAge).UnixMilli()
	var cursor uint64
	var deleted int64

	for {
		keys, next, err := r.rdb.Scan(ctx, cursor, updateKeyPrefix+"*", 100).Result()
		if err != nil {
			return deleted, err
		}

		for _, key := range keys {
			botID := key[len(updateKeyPrefix):]
			lastPoll, err := r.rdb.Get(ctx, lastPollPrefix+botID).Int64()
			if err != nil || lastPoll < threshold {
				pipe := r.rdb.Pipeline()
				pipe.Del(ctx, key)
				pipe.Del(ctx, lastPollPrefix+botID)
				if _, err := pipe.Exec(ctx); err == nil {
					deleted++
				}
			}
		}

		cursor = next
		if cursor == 0 {
			break
		}
	}

	return deleted, nil
}
