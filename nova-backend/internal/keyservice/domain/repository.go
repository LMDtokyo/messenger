package domain

import "context"

type KeyBundleRepository interface {
	Store(ctx context.Context, bundle *KeyBundle) error
	GetByFingerprint(ctx context.Context, fingerprint string) (*KeyBundle, error)
	ConsumeOneTimePreKey(ctx context.Context, fingerprint string) ([]byte, error)
	CountUnusedPreKeys(ctx context.Context, fingerprint string) (int, error)
	DeleteByUserID(ctx context.Context, userID string) error
}
