package usecase

import (
	"context"

	"github.com/novamsg/backend/internal/backup/domain"
)

type GetLatest struct {
	repo domain.BackupRepository
}

func NewGetLatest(r domain.BackupRepository) *GetLatest {
	return &GetLatest{repo: r}
}

func (uc *GetLatest) Execute(ctx context.Context, ownerFingerprint string) (*domain.Backup, error) {
	if ownerFingerprint == "" {
		return nil, domain.ErrMissingOwner
	}
	b, err := uc.repo.GetLatest(ctx, ownerFingerprint)
	if err != nil {
		return nil, err
	}
	if b == nil {
		return nil, domain.ErrBackupNotFound
	}
	return b, nil
}
