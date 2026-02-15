package usecase

import (
	"context"

	"github.com/novamsg/backend/internal/backup/domain"
	mediadomain "github.com/novamsg/backend/internal/media/domain"
)

type ConfirmUpload struct {
	repo  domain.BackupRepository
	store mediadomain.ObjectStore
}

func NewConfirmUpload(r domain.BackupRepository, s mediadomain.ObjectStore) *ConfirmUpload {
	return &ConfirmUpload{repo: r, store: s}
}

type ConfirmUploadInput struct {
	BackupID         string
	OwnerFingerprint string
}

func (uc *ConfirmUpload) Execute(ctx context.Context, in ConfirmUploadInput) (*domain.Backup, error) {
	if in.OwnerFingerprint == "" {
		return nil, domain.ErrMissingOwner
	}

	b, err := uc.repo.GetLatest(ctx, in.OwnerFingerprint)
	if err != nil {
		return nil, err
	}
	if b == nil {
		return nil, domain.ErrBackupNotFound
	}
	if b.BackupID != in.BackupID {
		return nil, domain.ErrBackupNotFound
	}

	actualSize, err := uc.store.Stat(ctx, b.Bucket, b.ObjectKey)
	if err != nil {
		return nil, err
	}

	b.SizeBytes = actualSize
	if err := uc.repo.Upsert(ctx, b); err != nil {
		return nil, err
	}
	return b, nil
}
