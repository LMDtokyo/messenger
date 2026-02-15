package usecase

import (
	"context"
	"errors"
	"time"

	"github.com/novamsg/backend/internal/auth/domain"
	"github.com/novamsg/backend/pkg/crypto"
)

const challengeTTL = 60 * time.Second

var ErrUserNotFound = errors.New("user not found")

type GetChallenge struct {
	users      domain.UserRepository
	challenges domain.ChallengeStore
}

func NewGetChallenge(
	users domain.UserRepository,
	challenges domain.ChallengeStore,
) *GetChallenge {
	return &GetChallenge{users: users, challenges: challenges}
}

type GetChallengeInput struct {
	IdentityKey []byte
}

type GetChallengeOutput struct {
	Nonce     []byte
	ExpiresAt time.Time
}

func (uc *GetChallenge) Execute(ctx context.Context, in GetChallengeInput) (*GetChallengeOutput, error) {
	if err := crypto.ValidatePublicKey(in.IdentityKey); err != nil {
		return nil, err
	}

	exists, err := uc.users.Exists(ctx, in.IdentityKey)
	if err != nil {
		return nil, err
	}
	if !exists {
		return nil, ErrUserNotFound
	}

	nonce, err := crypto.GenerateNonce()
	if err != nil {
		return nil, err
	}

	expiresAt := time.Now().Add(challengeTTL)

	challenge := &domain.Challenge{
		Nonce:     nonce,
		PublicKey: in.IdentityKey,
		ExpiresAt: expiresAt,
	}
	if err := uc.challenges.Set(ctx, challenge); err != nil {
		return nil, err
	}

	return &GetChallengeOutput{
		Nonce:     nonce,
		ExpiresAt: expiresAt,
	}, nil
}
