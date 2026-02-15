package domain

import (
	"errors"
	"time"
)

var (
	ErrBackupNotFound = errors.New("backup not found")
	ErrNotOwner       = errors.New("not the owner of this backup")
	ErrMissingOwner   = errors.New("owner_fingerprint is required")
	ErrInvalidSize    = errors.New("size_bytes must be positive")
	ErrTooLarge       = errors.New("backup exceeds 50 MB limit")
)

const (
	MaxBackupBytes int64  = 50 << 20 // 50 MiB
	Bucket         string = "nova-backups"
)

type Backup struct {
	BackupID         string
	OwnerFingerprint string
	SizeBytes        int64
	ChecksumSHA256   string
	Bucket           string
	ObjectKey        string
	Version          int32
	CreatedAt        time.Time
}
