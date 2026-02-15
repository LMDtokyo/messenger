package domain

import "context"

type BackupRepository interface {
	Upsert(ctx context.Context, backup *Backup) error
	GetLatest(ctx context.Context, ownerFingerprint string) (*Backup, error)
	Delete(ctx context.Context, ownerFingerprint string) error
}
