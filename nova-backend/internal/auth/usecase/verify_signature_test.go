package usecase

import (
	"context"
	"crypto/ed25519"
	"crypto/rand"
	"errors"
	"testing"
	"time"

	"github.com/novamsg/backend/internal/auth/domain"
	pkgcrypto "github.com/novamsg/backend/pkg/crypto"
)

func generateTestKeypair(t *testing.T) (ed25519.PublicKey, ed25519.PrivateKey) {
	t.Helper()
	pub, priv, err := ed25519.GenerateKey(rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	return pub, priv
}

func TestVerifySignature_HappyPath(t *testing.T) {
	pub, priv := generateTestKeypair(t)
	nonce := make([]byte, 32)
	rand.Read(nonce)
	signature := ed25519.Sign(priv, nonce)

	var sessionCreated bool
	uc := NewVerifySignature(
		&mockUserRepo{},
		&mockSessionRepo{
			createFn: func(_ context.Context, s *domain.Session) error {
				sessionCreated = true
				return nil
			},
		},
		&mockChallengeStore{
			getFn: func(_ context.Context, _ []byte) (*domain.Challenge, error) {
				return &domain.Challenge{
					Nonce:     nonce,
					PublicKey: pub,
					ExpiresAt: time.Now().Add(60 * time.Second),
				}, nil
			},
		},
		newTestJWTIssuer(t),
	)

	out, err := uc.Execute(context.Background(), VerifySignatureInput{
		IdentityKey: pub,
		Nonce:       nonce,
		Signature:   signature,
		DeviceID:    "dev-1",
		DeviceName:  "test",
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if out.Tokens.AccessToken == "" {
		t.Error("expected access token")
	}
	if out.UserID == "" {
		t.Error("expected user ID")
	}
	expectedFP := pkgcrypto.Fingerprint(pub)
	if out.UserID != expectedFP {
		t.Errorf("user ID = %s, want %s", out.UserID, expectedFP)
	}
	if !sessionCreated {
		t.Error("expected session to be created")
	}
}

func TestVerifySignature_ChallengeNotFound(t *testing.T) {
	pub, _ := generateTestKeypair(t)
	uc := NewVerifySignature(
		&mockUserRepo{},
		&mockSessionRepo{},
		&mockChallengeStore{
			getFn: func(_ context.Context, _ []byte) (*domain.Challenge, error) {
				return nil, errors.New("not found")
			},
		},
		newTestJWTIssuer(t),
	)

	_, err := uc.Execute(context.Background(), VerifySignatureInput{
		IdentityKey: pub,
		Nonce:       make([]byte, 32),
		Signature:   make([]byte, 64),
		DeviceID:    "dev-1",
	})
	if !errors.Is(err, ErrChallengeNotFound) {
		t.Errorf("err = %v, want ErrChallengeNotFound", err)
	}
}

func TestVerifySignature_NonceMismatch(t *testing.T) {
	pub, _ := generateTestKeypair(t)
	storedNonce := make([]byte, 32)
	rand.Read(storedNonce)
	differentNonce := make([]byte, 32)
	rand.Read(differentNonce)

	uc := NewVerifySignature(
		&mockUserRepo{},
		&mockSessionRepo{},
		&mockChallengeStore{
			getFn: func(_ context.Context, _ []byte) (*domain.Challenge, error) {
				return &domain.Challenge{
					Nonce:     storedNonce,
					PublicKey: pub,
					ExpiresAt: time.Now().Add(60 * time.Second),
				}, nil
			},
		},
		newTestJWTIssuer(t),
	)

	_, err := uc.Execute(context.Background(), VerifySignatureInput{
		IdentityKey: pub,
		Nonce:       differentNonce,
		Signature:   make([]byte, 64),
		DeviceID:    "dev-1",
	})
	if !errors.Is(err, ErrChallengeMismatch) {
		t.Errorf("err = %v, want ErrChallengeMismatch", err)
	}
}

func TestVerifySignature_Expired(t *testing.T) {
	pub, _ := generateTestKeypair(t)
	nonce := make([]byte, 32)
	rand.Read(nonce)

	uc := NewVerifySignature(
		&mockUserRepo{},
		&mockSessionRepo{},
		&mockChallengeStore{
			getFn: func(_ context.Context, _ []byte) (*domain.Challenge, error) {
				return &domain.Challenge{
					Nonce:     nonce,
					PublicKey: pub,
					ExpiresAt: time.Now().Add(-10 * time.Second),
				}, nil
			},
		},
		newTestJWTIssuer(t),
	)

	_, err := uc.Execute(context.Background(), VerifySignatureInput{
		IdentityKey: pub,
		Nonce:       nonce,
		Signature:   make([]byte, 64),
		DeviceID:    "dev-1",
	})
	if !errors.Is(err, ErrChallengeExpired) {
		t.Errorf("err = %v, want ErrChallengeExpired", err)
	}
}

func TestVerifySignature_InvalidSignature(t *testing.T) {
	pub, _ := generateTestKeypair(t)
	nonce := make([]byte, 32)
	rand.Read(nonce)
	badSig := make([]byte, 64)

	uc := NewVerifySignature(
		&mockUserRepo{},
		&mockSessionRepo{},
		&mockChallengeStore{
			getFn: func(_ context.Context, _ []byte) (*domain.Challenge, error) {
				return &domain.Challenge{
					Nonce:     nonce,
					PublicKey: pub,
					ExpiresAt: time.Now().Add(60 * time.Second),
				}, nil
			},
		},
		newTestJWTIssuer(t),
	)

	_, err := uc.Execute(context.Background(), VerifySignatureInput{
		IdentityKey: pub,
		Nonce:       nonce,
		Signature:   badSig,
		DeviceID:    "dev-1",
	})
	if !errors.Is(err, pkgcrypto.ErrSignatureInvalid) {
		t.Errorf("err = %v, want ErrSignatureInvalid", err)
	}
}

func TestVerifySignature_SessionCreateFails(t *testing.T) {
	pub, priv := generateTestKeypair(t)
	nonce := make([]byte, 32)
	rand.Read(nonce)
	signature := ed25519.Sign(priv, nonce)
	sessionErr := errors.New("session store down")

	uc := NewVerifySignature(
		&mockUserRepo{},
		&mockSessionRepo{
			createFn: func(_ context.Context, _ *domain.Session) error {
				return sessionErr
			},
		},
		&mockChallengeStore{
			getFn: func(_ context.Context, _ []byte) (*domain.Challenge, error) {
				return &domain.Challenge{
					Nonce:     nonce,
					PublicKey: pub,
					ExpiresAt: time.Now().Add(60 * time.Second),
				}, nil
			},
		},
		newTestJWTIssuer(t),
	)

	_, err := uc.Execute(context.Background(), VerifySignatureInput{
		IdentityKey: pub,
		Nonce:       nonce,
		Signature:   signature,
		DeviceID:    "dev-1",
	})
	if !errors.Is(err, sessionErr) {
		t.Errorf("err = %v, want %v", err, sessionErr)
	}
}
