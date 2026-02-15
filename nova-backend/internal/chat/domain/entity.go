package domain

import "time"

type Message struct {
	ChatID               string
	MessageID            string
	Timestamp            time.Time
	RecipientFingerprint string
	SealedEnvelope       []byte
	SenderFingerprint    string
	ContentType          uint8
	TTLSeconds           int
}

type DeliveryStatus struct {
	ChatID               string
	MessageID            string
	RecipientFingerprint string
	Status               uint8
	UpdatedAt            time.Time
}

type UserChat struct {
	ChatID        string
	LastMessageAt time.Time
	UnreadCount   int64
}

const (
	StatusSent      uint8 = 0
	StatusDelivered uint8 = 1
	StatusRead      uint8 = 2
)
