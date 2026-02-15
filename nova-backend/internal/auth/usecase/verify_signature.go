package usecase

import (
	"bytes"
	"context"
	"errors"
	"time"

	"github.com/novamsg/backend/internal/auth/domain"
	"github.com/novamsg/backend/pkg/crypto"
)

var (
	ErrChallengeNotFound = errors.New("challenge not found or expired")
	ErrChallengeMismatch = errors.New("nonce does not match stored challenge")
	ErrChallengeExpired  = errors.New("challenge has expired")
)

type VerifySignature struct {
	users      domain.UserRepository
	sessions   domain.SessionRepository
	challenges domain.ChallengeStore
	jwt        *JWTIssuer
}

func NewVerifySignature(
	users domain.UserRepository,
	sessions domain.SessionRepository,
	challenges domain.ChallengeStore,
	jwt *JWTIssuer,
) *VerifySignature {
	return &VerifySignature{
		users: users, sessions: sessions,
		challenges: challenges, jwt: jwt,
	}
}

type VerifySignatureInput struct {
	IdentityKey []byte
	Nonce       []byte
	Signature   []byte
	DeviceID    string
	DeviceName  string
}

type VerifySignatureOutput struct {
	Tokens TokenPairOutput
	UserID string
}

func (uc *VerifySignature) Execute(ctx context.Context, in VerifySignatureInput) (*VerifySignatureOutput, error) {
	stored, err := uc.challenges.Get(ctx, in.IdentityKey)
	if err != nil {
		return nil, ErrChallengeNotFound
	}

	if !bytes.Equal(stored.Nonce, in.Nonce) {
		return nil, ErrChallengeMismatch
	}

	if time.Now().After(stored.ExpiresAt) {
		return nil, ErrChallengeExpired
	}

	if err := crypto.VerifySignature(in.IdentityKey, in.Nonce, in.Signature); err != nil {
		return nil, err
	}

	_ = uc.challenges.Delete(ctx, in.IdentityKey)

	fingerprint := crypto.Fingerprint(in.IdentityKey)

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

	return &VerifySignatureOutput{
		Tokens: *tokens,
		UserID: fingerprint,
	}, nil
}
