package domain

import (
	"errors"
	"time"
)

var (
	ErrMediaNotFound    = errors.New("media file not found")
	ErrNotOwner         = errors.New("not the owner of this media")
	ErrQuotaExceeded    = errors.New("storage quota exceeded")
	ErrAlreadyConfirmed = errors.New("media file already confirmed")
	ErrNotConfirmed     = errors.New("media file not confirmed")
	ErrMissingMediaID   = errors.New("media_id is required")
	ErrMissingOwner     = errors.New("owner_fingerprint is required")
	ErrInvalidSize      = errors.New("size_bytes must be positive")
)

const (
	StatusPending   uint8 = 1
	StatusConfirmed uint8 = 2
)

type MediaFile struct {
	MediaID          string
	OwnerFingerprint string
	EncryptedHash    []byte
	SizeBytes        int64
	ContentType      string
	Bucket           string
	ObjectKey        string
	Status           uint8
	CreatedAt        time.Time
}

type Quota struct {
	UserFingerprint string
	UsedBytes       int64
	MaxBytes        int64
}

const DefaultMaxBytes int64 = 5 << 30 // 5 GiB
