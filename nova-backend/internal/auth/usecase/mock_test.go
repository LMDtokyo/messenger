package usecase

import (
	"context"
	"crypto/ed25519"
	"crypto/rand"
	"testing"

	"github.com/novamsg/backend/internal/auth/domain"
)

type mockUserRepo struct {
	createFn    func(ctx context.Context, user *domain.User, bundle *domain.KeyBundle) error
	existsFn    func(ctx context.Context, publicKey []byte) (bool, error)
	getByPubFn  func(ctx context.Context, publicKey []byte) (*domain.User, error)
	getByIDFn   func(ctx context.Context, id string) (*domain.User, error)
	deleteFn    func(ctx context.Context, id string) error
}

func (m *mockUserRepo) Create(ctx context.Context, user *domain.User, bundle *domain.KeyBundle) error {
	if m.createFn != nil {
		return m.createFn(ctx, user, bundle)
	}
	return nil
}

func (m *mockUserRepo) GetByPublicKey(ctx context.Context, publicKey []byte) (*domain.User, error) {
	if m.getByPubFn != nil {
		return m.getByPubFn(ctx, publicKey)
	}
	return nil, nil
}

func (m *mockUserRepo) GetByID(ctx context.Context, id string) (*domain.User, error) {
	if m.getByIDFn != nil {
		return m.getByIDFn(ctx, id)
	}
	return nil, nil
}

func (m *mockUserRepo) Delete(ctx context.Context, id string) error {
	if m.deleteFn != nil {
		return m.deleteFn(ctx, id)
	}
	return nil
}

func (m *mockUserRepo) Exists(ctx context.Context, publicKey []byte) (bool, error) {
	if m.existsFn != nil {
		return m.existsFn(ctx, publicKey)
	}
	return false, nil
}

type mockSessionRepo struct {
	createFn       func(ctx context.Context, session *domain.Session) error
	getByTokenFn   func(ctx context.Context, token string) (*domain.Session, error)
	listByUserFn   func(ctx context.Context, userID string) ([]*domain.Session, error)
	deleteByDevFn  func(ctx context.Context, userID, deviceID string) error
	deleteAllFn    func(ctx context.Context, userID string) error
	existsByDevFn  func(ctx context.Context, userID, deviceID string) (bool, error)
}

func (m *mockSessionRepo) Create(ctx context.Context, session *domain.Session) error {
	if m.createFn != nil {
		return m.createFn(ctx, session)
	}
	return nil
}

func (m *mockSessionRepo) GetByRefreshToken(ctx context.Context, token string) (*domain.Session, error) {
	if m.getByTokenFn != nil {
		return m.getByTokenFn(ctx, token)
	}
	return nil, nil
}

func (m *mockSessionRepo) ListByUserID(ctx context.Context, userID string) ([]*domain.Session, error) {
	if m.listByUserFn != nil {
		return m.listByUserFn(ctx, userID)
	}
	return nil, nil
}

func (m *mockSessionRepo) DeleteByDeviceID(ctx context.Context, userID, deviceID string) error {
	if m.deleteByDevFn != nil {
		return m.deleteByDevFn(ctx, userID, deviceID)
	}
	return nil
}

func (m *mockSessionRepo) DeleteAllByUserID(ctx context.Context, userID string) error {
	if m.deleteAllFn != nil {
		return m.deleteAllFn(ctx, userID)
	}
	return nil
}

func (m *mockSessionRepo) ExistsByDevice(ctx context.Context, userID, deviceID string) (bool, error) {
	if m.existsByDevFn != nil {
		return m.existsByDevFn(ctx, userID, deviceID)
	}
	return false, nil
}

type mockChallengeStore struct {
	setFn    func(ctx context.Context, challenge *domain.Challenge) error
	getFn    func(ctx context.Context, publicKey []byte) (*domain.Challenge, error)
	deleteFn func(ctx context.Context, publicKey []byte) error
}

func (m *mockChallengeStore) Set(ctx context.Context, challenge *domain.Challenge) error {
	if m.setFn != nil {
		return m.setFn(ctx, challenge)
	}
	return nil
}

func (m *mockChallengeStore) Get(ctx context.Context, publicKey []byte) (*domain.Challenge, error) {
	if m.getFn != nil {
		return m.getFn(ctx, publicKey)
	}
	return nil, nil
}

func (m *mockChallengeStore) Delete(ctx context.Context, publicKey []byte) error {
	if m.deleteFn != nil {
		return m.deleteFn(ctx, publicKey)
	}
	return nil
}

func newTestJWTIssuer(t *testing.T) *JWTIssuer {
	t.Helper()
	pub, priv, err := ed25519.GenerateKey(rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	return &JWTIssuer{privateKey: priv, publicKey: pub}
}
