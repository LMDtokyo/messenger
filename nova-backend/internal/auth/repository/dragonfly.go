package repository

import (
	"context"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"time"

	"github.com/redis/go-redis/v9"

	"github.com/novamsg/backend/internal/auth/domain"
)

type DragonflyChallengeStore struct {
	client *redis.Client
}

func NewDragonflyChallengeStore(client *redis.Client) *DragonflyChallengeStore {
	return &DragonflyChallengeStore{client: client}
}

func (s *DragonflyChallengeStore) Set(ctx context.Context, ch *domain.Challenge) error {
	key := challengeKey(ch.PublicKey)
	ttl := time.Until(ch.ExpiresAt)
	if ttl <= 0 {
		ttl = 60 * time.Second
	}

	data, err := json.Marshal(challengeData{
		Nonce:     ch.Nonce,
		ExpiresAt: ch.ExpiresAt.Unix(),
	})
	if err != nil {
		return err
	}

	return s.client.Set(ctx, key, data, ttl).Err()
}

func (s *DragonflyChallengeStore) Get(ctx context.Context, publicKey []byte) (*domain.Challenge, error) {
	key := challengeKey(publicKey)

	val, err := s.client.Get(ctx, key).Bytes()
	if err != nil {
		return nil, err
	}

	var cd challengeData
	if err := json.Unmarshal(val, &cd); err != nil {
		return nil, err
	}

	return &domain.Challenge{
		Nonce:     cd.Nonce,
		PublicKey: publicKey,
		ExpiresAt: time.Unix(cd.ExpiresAt, 0),
	}, nil
}

func (s *DragonflyChallengeStore) Delete(ctx context.Context, publicKey []byte) error {
	return s.client.Del(ctx, challengeKey(publicKey)).Err()
}

type challengeData struct {
	Nonce     []byte `json:"n"`
	ExpiresAt int64  `json:"e"`
}

func challengeKey(publicKey []byte) string {
	return fmt.Sprintf("challenge:%s", hex.EncodeToString(publicKey))
}
