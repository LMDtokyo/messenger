package domain

import (
	"context"
	"net/url"
	"time"
)

type MediaRepository interface {
	Create(ctx context.Context, file *MediaFile) error
	GetByID(ctx context.Context, mediaID string) (*MediaFile, error)
	Confirm(ctx context.Context, mediaID string, encryptedHash []byte, sizeBytes int64) error
	Delete(ctx context.Context, mediaID string) error
}

type QuotaRepository interface {
	Get(ctx context.Context, userFingerprint string) (*Quota, error)
	IncrementUsed(ctx context.Context, userFingerprint string, bytes int64) error
	DecrementUsed(ctx context.Context, userFingerprint string, bytes int64) error
}

type ObjectStore interface {
	PresignedPut(ctx context.Context, bucket, key, contentType string, ttl time.Duration) (*url.URL, error)
	PresignedGet(ctx context.Context, bucket, key string, ttl time.Duration) (*url.URL, error)
	Stat(ctx context.Context, bucket, key string) (int64, error)
	Remove(ctx context.Context, bucket, key string) error
}
