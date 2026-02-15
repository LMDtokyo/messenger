package usecase

import (
	"context"
	"crypto/ed25519"
	"crypto/rand"
	"crypto/sha256"
	"encoding/binary"
	"errors"
	"math/bits"
	"testing"

	"github.com/novamsg/backend/internal/auth/domain"
	pkgcrypto "github.com/novamsg/backend/pkg/crypto"
)

func solvePoW(nonce []byte, difficulty uint32) uint64 {
	for counter := uint64(0); ; counter++ {
		buf := make([]byte, len(nonce)+8)
		copy(buf, nonce)
		binary.BigEndian.PutUint64(buf[len(nonce):], counter)
		hash := sha256.Sum256(buf)
		lz := 0
		for _, b := range hash {
			z := bits.LeadingZeros8(b)
			lz += z
			if z < 8 {
				break
			}
		}
		if lz >= int(difficulty) {
			return counter
		}
	}
}

func validRegisterInput(t *testing.T) (RegisterDeviceInput, ed25519.PublicKey) {
	t.Helper()
	pub, priv, _ := ed25519.GenerateKey(rand.Reader)
	spk, _, _ := ed25519.GenerateKey(rand.Reader)
	spkSig := ed25519.Sign(priv, spk)
	powNonce := make([]byte, 32)
	rand.Read(powNonce)
	counter := solvePoW(powNonce, 1)

	return RegisterDeviceInput{
		IdentityKey:     pub,
		SignedPreKey:    spk,
		PreKeySignature: spkSig,
		PreKeyID:        1,
		OneTimePreKeys:  [][]byte{make([]byte, 32)},
		PoWNonce:        powNonce,
		PoWCounter:      counter,
		PoWDifficulty:   1,
		DeviceID:        "dev-1",
		DeviceName:      "test",
	}, pub
}

func TestRegisterDevice_HappyPath(t *testing.T) {
	input, pub := validRegisterInput(t)

	var userCreated bool
	uc := NewRegisterDevice(
		&mockUserRepo{
			existsFn: func(_ context.Context, _ []byte) (bool, error) { return false, nil },
			createFn: func(_ context.Context, u *domain.User, b *domain.KeyBundle) error {
				userCreated = true
				if u.ID != pkgcrypto.Fingerprint(pub) {
					t.Errorf("user ID = %s, want fingerprint", u.ID)
				}
				return nil
			},
		},
		&mockSessionRepo{},
		newTestJWTIssuer(t),
	)

	out, err := uc.Execute(context.Background(), input)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if out.Tokens.AccessToken == "" {
		t.Error("expected access token")
	}
	if out.UserID != pkgcrypto.Fingerprint(pub) {
		t.Errorf("user ID mismatch")
	}
	if !userCreated {
		t.Error("expected user to be created")
	}
}

func TestRegisterDevice_InvalidPublicKey(t *testing.T) {
	input, _ := validRegisterInput(t)
	input.IdentityKey = make([]byte, 31)

	uc := NewRegisterDevice(&mockUserRepo{}, &mockSessionRepo{}, newTestJWTIssuer(t))

	_, err := uc.Execute(context.Background(), input)
	if !errors.Is(err, pkgcrypto.ErrInvalidKeyLength) {
		t.Errorf("err = %v, want ErrInvalidKeyLength", err)
	}
}

func TestRegisterDevice_InvalidPoW(t *testing.T) {
	input, _ := validRegisterInput(t)
	input.PoWCounter = 0
	input.PoWDifficulty = 32

	uc := NewRegisterDevice(&mockUserRepo{}, &mockSessionRepo{}, newTestJWTIssuer(t))

	_, err := uc.Execute(context.Background(), input)
	if !errors.Is(err, pkgcrypto.ErrInvalidProofOfWork) {
		t.Errorf("err = %v, want ErrInvalidProofOfWork", err)
	}
}

func TestRegisterDevice_InvalidPreKeySignature(t *testing.T) {
	input, _ := validRegisterInput(t)
	input.PreKeySignature = make([]byte, 64)

	uc := NewRegisterDevice(&mockUserRepo{}, &mockSessionRepo{}, newTestJWTIssuer(t))

	_, err := uc.Execute(context.Background(), input)
	if !errors.Is(err, pkgcrypto.ErrSignatureInvalid) {
		t.Errorf("err = %v, want ErrSignatureInvalid", err)
	}
}

func TestRegisterDevice_AlreadyExists(t *testing.T) {
	input, _ := validRegisterInput(t)

	uc := NewRegisterDevice(
		&mockUserRepo{
			existsFn: func(_ context.Context, _ []byte) (bool, error) { return true, nil },
		},
		&mockSessionRepo{},
		newTestJWTIssuer(t),
	)

	_, err := uc.Execute(context.Background(), input)
	if !errors.Is(err, ErrUserAlreadyExists) {
		t.Errorf("err = %v, want ErrUserAlreadyExists", err)
	}
}

func TestRegisterDevice_CreateFails(t *testing.T) {
	input, _ := validRegisterInput(t)
	repoErr := errors.New("db down")

	uc := NewRegisterDevice(
		&mockUserRepo{
			existsFn: func(_ context.Context, _ []byte) (bool, error) { return false, nil },
			createFn: func(_ context.Context, _ *domain.User, _ *domain.KeyBundle) error {
				return repoErr
			},
		},
		&mockSessionRepo{},
		newTestJWTIssuer(t),
	)

	_, err := uc.Execute(context.Background(), input)
	if !errors.Is(err, repoErr) {
		t.Errorf("err = %v, want %v", err, repoErr)
	}
}
