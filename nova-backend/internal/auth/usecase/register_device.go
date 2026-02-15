package usecase

import (
	"context"
	"errors"
	"time"

	"github.com/novamsg/backend/internal/auth/domain"
	"github.com/novamsg/backend/pkg/crypto"
)

var ErrUserAlreadyExists = errors.New("user with this public key already exists")

type RegisterDevice struct {
	users    domain.UserRepository
	sessions domain.SessionRepository
	jwt      *JWTIssuer
}

func NewRegisterDevice(
	users domain.UserRepository,
	sessions domain.SessionRepository,
	jwt *JWTIssuer,
) *RegisterDevice {
	return &RegisterDevice{users: users, sessions: sessions, jwt: jwt}
}

type RegisterDeviceInput struct {
	IdentityKey    []byte
	SignedPreKey   []byte
	PreKeySignature []byte
	PreKeyID       uint64
	OneTimePreKeys [][]byte
	PoWNonce       []byte
	PoWCounter     uint64
	PoWDifficulty  uint32
	DeviceID       string
	DeviceName     string
}

type RegisterDeviceOutput struct {
	Tokens TokenPairOutput
	UserID string
}

func (uc *RegisterDevice) Execute(ctx context.Context, in RegisterDeviceInput) (*RegisterDeviceOutput, error) {
	if err := crypto.ValidatePublicKey(in.IdentityKey); err != nil {
		return nil, err
	}

	if err := crypto.ValidateProofOfWork(in.PoWNonce, in.PoWCounter, in.PoWDifficulty); err != nil {
		return nil, err
	}

	if err := crypto.VerifySignature(in.IdentityKey, in.SignedPreKey, in.PreKeySignature); err != nil {
		return nil, err
	}

	exists, err := uc.users.Exists(ctx, in.IdentityKey)
	if err != nil {
		return nil, err
	}
	if exists {
		return nil, ErrUserAlreadyExists
	}

	fingerprint := crypto.Fingerprint(in.IdentityKey)

	user := &domain.User{
		ID:          fingerprint,
		PublicKey:   in.IdentityKey,
		DisplayName: "Anonymous",
		CreatedAt:   time.Now(),
	}

	bundle := &domain.KeyBundle{
		IdentityKey: in.IdentityKey,
		SignedPreKey: domain.SignedPreKey{
			Key:       in.SignedPreKey,
			Signature: in.PreKeySignature,
			KeyID:     in.PreKeyID,
		},
		OneTimePreKeys: in.OneTimePreKeys,
	}

	if err := uc.users.Create(ctx, user, bundle); err != nil {
		return nil, err
	}

	tokens, err := uc.jwt.Issue(fingerprint, in.DeviceID)
	if err != nil {
		return nil, err
	}

	session := &domain.Session{
		UserID:       fingerprint,
		DeviceID:     in.DeviceID,
		DeviceName:   in.DeviceName,
		RefreshToken: tokens.RefreshToken,
		CreatedAt:    time.Now(),
	}
	if err := uc.sessions.Create(ctx, session); err != nil {
		return nil, err
	}

	return &RegisterDeviceOutput{
		Tokens: *tokens,
		UserID: fingerprint,
	}, nil
}
