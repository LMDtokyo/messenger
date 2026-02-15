package usecase

import (
	"context"
	"fmt"
	"time"

	"github.com/google/uuid"

	"github.com/novamsg/backend/internal/backup/domain"
	mediadomain "github.com/novamsg/backend/internal/media/domain"
)

const uploadURLTTL = 5 * time.Minute

type RequestUpload struct {
	repo  domain.BackupRepository
	store mediadomain.ObjectStore
}

func NewRequestUpload(r domain.BackupRepository, s mediadomain.ObjectStore) *RequestUpload {
	return &RequestUpload{repo: r, store: s}
}

type RequestUploadInput struct {
	OwnerFingerprint string
	SizeBytes        int64
	ChecksumSHA256   string
}

type RequestUploadOutput struct {
	BackupID  string
	UploadURL string
}

func (uc *RequestUpload) Execute(ctx context.Context, in RequestUploadInput) (*RequestUploadOutput, error) {
	if in.OwnerFingerprint == "" {
		return nil, domain.ErrMissingOwner
	}
	if in.SizeBytes <= 0 {
		return nil, domain.ErrInvalidSize
	}
	if in.SizeBytes > domain.MaxBackupBytes {
		return nil, domain.ErrTooLarge
	}

	old, err := uc.repo.GetLatest(ctx, in.OwnerFingerprint)
	if err != nil {
		return nil, err
	}
	if old != nil {
		_ = uc.store.Remove(ctx, old.Bucket, old.ObjectKey)
	}

	backupID := uuid.NewString()
	objectKey := fmt.Sprintf("backups/%s/%s", in.OwnerFingerprint, backupID)

	presignedURL, err := uc.store.PresignedPut(ctx, domain.Bucket, objectKey, "application/octet-stream", uploadURLTTL)
	if err != nil {
		return nil, err
	}

	b := &domain.Backup{
		BackupID:         backupID,
		OwnerFingerprint: in.OwnerFingerprint,
		SizeBytes:        in.SizeBytes,
		ChecksumSHA256:   in.ChecksumSHA256,
		Bucket:           domain.Bucket,
		ObjectKey:        objectKey,
		Version:          1,
		CreatedAt:        time.Now(),
	}
	if err := uc.repo.Upsert(ctx, b); err != nil {
		return nil, err
	}

	return &RequestUploadOutput{
		BackupID:  backupID,
		UploadURL: presignedURL.String(),
	}, nil
}
