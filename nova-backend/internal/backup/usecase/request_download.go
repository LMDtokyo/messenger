package usecase

import (
	"context"
	"time"

	"github.com/novamsg/backend/internal/backup/domain"
	mediadomain "github.com/novamsg/backend/internal/media/domain"
)

const downloadURLTTL = 1 * time.Hour

type RequestDownload struct {
	repo  domain.BackupRepository
	store mediadomain.ObjectStore
}

func NewRequestDownload(r domain.BackupRepository, s mediadomain.ObjectStore) *RequestDownload {
	return &RequestDownload{repo: r, store: s}
}

type RequestDownloadOutput struct {
	DownloadURL string
}

func (uc *RequestDownload) Execute(ctx context.Context, ownerFingerprint string) (*RequestDownloadOutput, error) {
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

	presignedURL, err := uc.store.PresignedGet(ctx, b.Bucket, b.ObjectKey, downloadURLTTL)
	if err != nil {
		return nil, err
	}

	return &RequestDownloadOutput{DownloadURL: presignedURL.String()}, nil
}
