package usecase

import (
	"context"

	"github.com/novamsg/backend/internal/user/domain"
)

type LoadSettings struct {
	settings domain.SettingsRepository
}

func NewLoadSettings(settings domain.SettingsRepository) *LoadSettings {
	return &LoadSettings{settings: settings}
}

func (uc *LoadSettings) Execute(ctx context.Context, userID string) (*domain.Settings, error) {
	return uc.settings.Get(ctx, userID)
}
