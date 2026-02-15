package usecase

import (
	"context"
	"crypto/ed25519"
	"crypto/rand"
	"errors"
	"testing"

	"github.com/novamsg/backend/internal/auth/domain"
	pkgcrypto "github.com/novamsg/backend/pkg/crypto"
)

func TestGetChallenge_HappyPath(t *testing.T) {
	pub, _, _ := ed25519.GenerateKey(rand.Reader)

	uc := NewGetChallenge(
		&mockUserRepo{
			existsFn: func(_ context.Context, _ []byte) (bool, error) { return true, nil },
		},
		&mockChallengeStore{},
	)

	out, err := uc.Execute(context.Background(), GetChallengeInput{IdentityKey: pub})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if len(out.Nonce) != 32 {
		t.Errorf("nonce length = %d, want 32", len(out.Nonce))
	}
	if out.ExpiresAt.IsZero() {
		t.Error("expected non-zero expiry")
	}
}

func TestGetChallenge_InvalidKey(t *testing.T) {
	uc := NewGetChallenge(&mockUserRepo{}, &mockChallengeStore{})

	_, err := uc.Execute(context.Background(), GetChallengeInput{IdentityKey: make([]byte, 31)})
	if !errors.Is(err, pkgcrypto.ErrInvalidKeyLength) {
		t.Errorf("err = %v, want ErrInvalidKeyLength", err)
	}
}

func TestGetChallenge_UserNotFound(t *testing.T) {
	pub, _, _ := ed25519.GenerateKey(rand.Reader)

	uc := NewGetChallenge(
		&mockUserRepo{
			existsFn: func(_ context.Context, _ []byte) (bool, error) { return false, nil },
		},
		&mockChallengeStore{},
	)

	_, err := uc.Execute(context.Background(), GetChallengeInput{IdentityKey: pub})
	if !errors.Is(err, ErrUserNotFound) {
		t.Errorf("err = %v, want ErrUserNotFound", err)
	}
}

func TestGetChallenge_StoreError(t *testing.T) {
	pub, _, _ := ed25519.GenerateKey(rand.Reader)
	storeErr := errors.New("store down")

	uc := NewGetChallenge(
		&mockUserRepo{
			existsFn: func(_ context.Context, _ []byte) (bool, error) { return true, nil },
		},
		&mockChallengeStore{
			setFn: func(_ context.Context, _ *domain.Challenge) error {
				return storeErr
			},
		},
	)

	_, err := uc.Execute(context.Background(), GetChallengeInput{IdentityKey: pub})
	if !errors.Is(err, storeErr) {
		t.Errorf("err = %v, want %v", err, storeErr)
	}
}
