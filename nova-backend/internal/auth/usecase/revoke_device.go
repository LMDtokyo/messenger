package usecase

import (
	"context"

	"github.com/novamsg/backend/internal/auth/domain"
)

type RevokeDevice struct {
	sessions domain.SessionRepository
}

func NewRevokeDevice(sessions domain.SessionRepository) *RevokeDevice {
	return &RevokeDevice{sessions: sessions}
}

type RevokeDeviceInput struct {
	UserID   string
	DeviceID string
}

func (uc *RevokeDevice) Execute(ctx context.Context, in RevokeDeviceInput) error {
	return uc.sessions.DeleteByDeviceID(ctx, in.UserID, in.DeviceID)
}
