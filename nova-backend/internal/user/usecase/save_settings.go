package usecase

import (
	"context"

	"github.com/novamsg/backend/internal/user/domain"
)

type SaveSettings struct {
	settings domain.SettingsRepository
}

func NewSaveSettings(settings domain.SettingsRepository) *SaveSettings {
	return &SaveSettings{settings: settings}
}

type SaveSettingsInput struct {
	UserID                string
	DisplayName           string
	PrivacyOverlayEnabled bool
	PanicHotkey           string
	PanicCleanMessages    bool
	PanicCleanKeys        bool
	PanicCleanMedia       bool
	OhttpRelay            string
	CacheRetentionDays    int
	StatusEmoji           string
	StatusText            string
	NotificationsEnabled  bool
	NotificationSound     bool
	NotifyDMs             bool
	NotifyGroups          bool
	AnonymousPush         bool
	HidePreview           bool
	AutoCleanupEnabled    bool
	AutoCleanupDays       int
	AutoDestructDays      int
	ThemeID               string
	AccentColor           string
	BorderRadius          int
	BubbleStyle           string
	ChatBgType            string
	ChatBgValue           string
	FractalVariant        int
}

func (uc *SaveSettings) Execute(ctx context.Context, in SaveSettingsInput) error {
	return uc.settings.Upsert(ctx, &domain.Settings{
		UserID:                in.UserID,
		DisplayName:           in.DisplayName,
		PrivacyOverlayEnabled: in.PrivacyOverlayEnabled,
		PanicHotkey:           in.PanicHotkey,
		PanicCleanMessages:    in.PanicCleanMessages,
		PanicCleanKeys:        in.PanicCleanKeys,
		PanicCleanMedia:       in.PanicCleanMedia,
		OhttpRelay:            in.OhttpRelay,
		CacheRetentionDays:    in.CacheRetentionDays,
		StatusEmoji:           in.StatusEmoji,
		StatusText:            in.StatusText,
		NotificationsEnabled:  in.NotificationsEnabled,
		NotificationSound:     in.NotificationSound,
		NotifyDMs:             in.NotifyDMs,
		NotifyGroups:          in.NotifyGroups,
		AnonymousPush:         in.AnonymousPush,
		HidePreview:           in.HidePreview,
		AutoCleanupEnabled:    in.AutoCleanupEnabled,
		AutoCleanupDays:       in.AutoCleanupDays,
		AutoDestructDays:      in.AutoDestructDays,
		ThemeID:               in.ThemeID,
		AccentColor:           in.AccentColor,
		BorderRadius:          in.BorderRadius,
		BubbleStyle:           in.BubbleStyle,
		ChatBgType:            in.ChatBgType,
		ChatBgValue:           in.ChatBgValue,
		FractalVariant:        in.FractalVariant,
	})
}
