package repository

import (
	"context"
	"encoding/json"
	"fmt"

	"github.com/redis/go-redis/v9"

	"github.com/novamsg/backend/internal/bot/domain"
)

const retryKey = "webhook:retry"

type DragonflyRetryRepo struct {
	rdb *redis.Client
}

func NewDragonflyRetryRepo(rdb *redis.Client) *DragonflyRetryRepo {
	return &DragonflyRetryRepo{rdb: rdb}
}

type retryEntry struct {
	BotID    string `json:"b"`
	UpdateID int64  `json:"u"`
	Payload  string `json:"p"`
	Attempt  int    `json:"a"`
}

func (r *DragonflyRetryRepo) Enqueue(ctx context.Context, d *domain.WebhookDelivery) error {
	data, err := json.Marshal(retryEntry{
		BotID: d.BotID, UpdateID: d.UpdateID,
		Payload: string(d.Payload), Attempt: d.Attempt,
	})
	if err != nil {
		return err
	}
	return r.rdb.ZAdd(ctx, retryKey, redis.Z{
		Score:  float64(d.NextRetry),
		Member: string(data),
	}).Err()
}

func (r *DragonflyRetryRepo) PollReady(ctx context.Context, now int64, limit int) ([]*domain.WebhookDelivery, error) {
	vals, err := r.rdb.ZRangeByScore(ctx, retryKey, &redis.ZRangeBy{
		Min: "0", Max: fmt.Sprintf("%d", now),
		Count: int64(limit),
	}).Result()
	if err != nil {
		return nil, err
	}
	out := make([]*domain.WebhookDelivery, 0, len(vals))
	for _, v := range vals {
		var e retryEntry
		if json.Unmarshal([]byte(v), &e) != nil {
			continue
		}
		out = append(out, &domain.WebhookDelivery{
			BotID: e.BotID, UpdateID: e.UpdateID,
			Payload: []byte(e.Payload), Attempt: e.Attempt,
		})
	}
	return out, nil
}

func (r *DragonflyRetryRepo) Remove(ctx context.Context, botID string, updateID int64) error {
	vals, err := r.rdb.ZRange(ctx, retryKey, 0, -1).Result()
	if err != nil {
		return err
	}
	for _, v := range vals {
		var e retryEntry
		if json.Unmarshal([]byte(v), &e) != nil {
			continue
		}
		if e.BotID == botID && e.UpdateID == updateID {
			return r.rdb.ZRem(ctx, retryKey, v).Err()
		}
	}
	return nil
}
