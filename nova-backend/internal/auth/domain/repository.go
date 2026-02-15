package domain

import "context"

type UserRepository interface {
	Create(ctx context.Context, user *User, bundle *KeyBundle) error
	GetByPublicKey(ctx context.Context, publicKey []byte) (*User, error)
	GetByID(ctx context.Context, id string) (*User, error)
	Exists(ctx context.Context, publicKey []byte) (bool, error)
	Delete(ctx context.Context, id string) error
}

type SessionRepository interface {
	Create(ctx context.Context, session *Session) error
	GetByRefreshToken(ctx context.Context, token string) (*Session, error)
	ListByUserID(ctx context.Context, userID string) ([]*Session, error)
	DeleteByDeviceID(ctx context.Context, userID, deviceID string) error
	DeleteAllByUserID(ctx context.Context, userID string) error
	ExistsByDevice(ctx context.Context, userID, deviceID string) (bool, error)
}

type ChallengeStore interface {
	Set(ctx context.Context, challenge *Challenge) error
	Get(ctx context.Context, publicKey []byte) (*Challenge, error)
	Delete(ctx context.Context, publicKey []byte) error
}
