package domain

import "time"

type User struct {
	ID          string
	PublicKey   []byte
	DisplayName string
	CreatedAt   time.Time
}

type KeyBundle struct {
	IdentityKey    []byte
	SignedPreKey   SignedPreKey
	OneTimePreKeys [][]byte
}

type SignedPreKey struct {
	Key       []byte
	Signature []byte
	KeyID     uint64
}

type Challenge struct {
	Nonce     []byte
	PublicKey []byte
	ExpiresAt time.Time
}

type Session struct {
	ID           string
	UserID       string
	DeviceID     string
	DeviceName   string
	RefreshToken string
	CreatedAt    time.Time
}
