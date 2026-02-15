package usecase

import (
	"bytes"
	"context"
	"errors"
	"time"

	"github.com/novamsg/backend/internal/auth/domain"
	keydomain "github.com/novamsg/backend/internal/keyservice/domain"
	"github.com/novamsg/backend/pkg/crypto"
)

var (
	ErrDeleteChallengeMismatch = errors.New("challenge nonce mismatch")
	ErrDeleteChallengeExpired  = errors.New("challenge expired")
	ErrDeleteSignatureInvalid  = errors.New("signature invalid")
)

type DeleteAccount struct {
	users      domain.UserRepository
	sessions   domain.SessionRepository
	challenges domain.ChallengeStore
	keys       keydomain.KeyBundleRepository
}

func NewDeleteAccount(
	users domain.UserRepository,
	sessions domain.SessionRepository,
	challenges domain.ChallengeStore,
	keys keydomain.KeyBundleRepository,
) *DeleteAccount {
	return &DeleteAccount{
		users:      users,
		sessions:   sessions,
		challenges: challenges,
		keys:       keys,
	}
}

type DeleteAccountInput struct {
	IdentityKey []byte
	Nonce       []byte
	Signature   []byte
}

func (uc *DeleteAccount) Execute(ctx context.Context, in DeleteAccountInput) error {
	if err := crypto.ValidatePublicKey(in.IdentityKey); err != nil {
		return err
	}

	stored, err := uc.challenges.Get(ctx, in.IdentityKey)
	if err != nil {
		return ErrChallengeNotFound
	}

	if !bytes.Equal(stored.Nonce, in.Nonce) {
		return ErrDeleteChallengeMismatch
	}
	if time.Now().After(stored.ExpiresAt) {
		return ErrDeleteChallengeExpired
	}

	if err := crypto.VerifySignature(in.IdentityKey, in.Nonce, in.Signature); err != nil {
		return ErrDeleteSignatureInvalid
	}

	_ = uc.challenges.Delete(ctx, in.IdentityKey)

	fingerprint := crypto.Fingerprint(in.IdentityKey)

	if err := uc.keys.DeleteByUserID(ctx, fingerprint); err != nil {
		return err
	}

	if err := uc.sessions.DeleteAllByUserID(ctx, fingerprint); err != nil {
		return err
	}

	return uc.users.Delete(ctx, fingerprint)
}
