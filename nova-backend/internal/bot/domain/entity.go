package domain

import "time"

type Bot struct {
	BotID       string
	OwnerID     string
	DisplayName string
	Description string
	AvatarURL   string
	TokenHash   []byte
	Active      bool
	CreatedAt   time.Time
}

type Conversation struct {
	BotID           string
	UserFingerprint string
	StartedAt       time.Time
}
