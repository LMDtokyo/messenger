package repository

import (
	"context"
	"encoding/json"
	"fmt"
	"time"

	"github.com/redis/go-redis/v9"

	"github.com/novamsg/backend/internal/sfu/domain"
)

const roomTTL = 4 * time.Hour

type DragonflyRoomRepo struct {
	client *redis.Client
}

func NewDragonflyRoomRepo(client *redis.Client) *DragonflyRoomRepo {
	return &DragonflyRoomRepo{client: client}
}

func (r *DragonflyRoomRepo) Create(ctx context.Context, room *domain.Room) error {
	key := roomKey(room.ID)
	data, err := json.Marshal(room)
	if err != nil {
		return err
	}
	pipe := r.client.Pipeline()
	pipe.Set(ctx, key, data, roomTTL)
	_, err = pipe.Exec(ctx)
	return err
}

func (r *DragonflyRoomRepo) Get(ctx context.Context, roomID string) (*domain.Room, error) {
	raw, err := r.client.Get(ctx, roomKey(roomID)).Bytes()
	if err != nil {
		return nil, err
	}
	var room domain.Room
	if err := json.Unmarshal(raw, &room); err != nil {
		return nil, err
	}
	return &room, nil
}

func (r *DragonflyRoomRepo) AddParticipant(ctx context.Context, roomID string, p *domain.RoomParticipant) error {
	data, err := json.Marshal(p)
	if err != nil {
		return err
	}
	pipe := r.client.Pipeline()
	pipe.HSet(ctx, peersKey(roomID), p.Fingerprint, data)
	pipe.Expire(ctx, peersKey(roomID), roomTTL)
	_, err = pipe.Exec(ctx)
	return err
}

func (r *DragonflyRoomRepo) RemoveParticipant(ctx context.Context, roomID, fingerprint string) error {
	return r.client.HDel(ctx, peersKey(roomID), fingerprint).Err()
}

func (r *DragonflyRoomRepo) ListParticipants(ctx context.Context, roomID string) ([]*domain.RoomParticipant, error) {
	vals, err := r.client.HGetAll(ctx, peersKey(roomID)).Result()
	if err != nil {
		return nil, err
	}
	participants := make([]*domain.RoomParticipant, 0, len(vals))
	for _, raw := range vals {
		var p domain.RoomParticipant
		if err := json.Unmarshal([]byte(raw), &p); err != nil {
			continue
		}
		participants = append(participants, &p)
	}
	return participants, nil
}

func (r *DragonflyRoomRepo) ParticipantCount(ctx context.Context, roomID string) (int, error) {
	n, err := r.client.HLen(ctx, peersKey(roomID)).Result()
	return int(n), err
}

func (r *DragonflyRoomRepo) Delete(ctx context.Context, roomID string) error {
	pipe := r.client.Pipeline()
	pipe.Del(ctx, roomKey(roomID))
	pipe.Del(ctx, peersKey(roomID))
	_, err := pipe.Exec(ctx)
	return err
}

func roomKey(roomID string) string {
	return fmt.Sprintf("sfu:room:%s", roomID)
}

func peersKey(roomID string) string {
	return fmt.Sprintf("sfu:room:%s:peers", roomID)
}
