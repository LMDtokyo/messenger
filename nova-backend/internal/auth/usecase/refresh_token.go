package usecase

import (
	"context"
	"errors"
	"time"

	"github.com/novamsg/backend/internal/auth/domain"
)

var (
	ErrRefreshTokenNotFound = errors.New("refresh token not found")
	ErrSessionExpired       = errors.New("session expired")
)

type RefreshToken struct {
	sessions domain.SessionRepository
	jwt      *JWTIssuer
}

func NewRefreshToken(sessions domain.SessionRepository, jwt *JWTIssuer) *RefreshToken {
	return &RefreshToken{sessions: sessions, jwt: jwt}
}

type RefreshTokenInput struct {
	RefreshToken string
}

func (uc *RefreshToken) Execute(ctx context.Context, in RefreshTokenInput) (*TokenPairOutput, error) {
	old, err := uc.sessions.GetByRefreshToken(ctx, in.RefreshToken)
	if err != nil {
		return nil, ErrRefreshTokenNotFound
	}

	_ = uc.sessions.DeleteByDeviceID(ctx, old.UserID, old.DeviceID)

	tokens, err := uc.jwt.Issue(old.UserID, old.DeviceID)
	if err != nil {
		return nil, err
	}

	session := &domain.Session{
		UserID:       old.UserID,
		DeviceID:     old.DeviceID,
		DeviceName:   old.DeviceName,
		RefreshToken: tokens.RefreshToken,
		CreatedAt:    time.Now(),
	}
	if err := uc.sessions.Create(ctx, session); err != nil {
		return nil, err
	}

	return tokens, nil
}
