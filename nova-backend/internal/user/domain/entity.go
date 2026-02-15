package domain

import "time"

type Contact struct {
	OwnerID     string
	Fingerprint string
	DisplayName string
	PublicKey   string
	AvatarURL   string
	AddedAt     time.Time
	Verified    bool
	UpdatedAt   time.Time
	Version     int
	Deleted     bool
}

type Settings struct {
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

func DefaultSettings(userID string) *Settings {
	return &Settings{
		UserID:                userID,
		PrivacyOverlayEnabled: true,
		PanicHotkey:           "Ctrl+Shift+X",
		PanicCleanMessages:    true,
		PanicCleanKeys:        true,
		PanicCleanMedia:       true,
		OhttpRelay:            "default",
		CacheRetentionDays:    30,
		NotificationsEnabled:  true,
		NotificationSound:     true,
		NotifyDMs:             true,
		NotifyGroups:          true,
		AnonymousPush:         true,
		AutoCleanupDays:       90,
		ThemeID:               "stealth",
		AccentColor:           "#00F0FF",
		BorderRadius:          4,
		BubbleStyle:           "flat",
		ChatBgType:            "solid",
		ChatBgValue:           "transparent",
	}
}
