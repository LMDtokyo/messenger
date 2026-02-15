package usecase

import (
	"context"
	"fmt"
	"time"

	"github.com/google/uuid"

	"github.com/novamsg/backend/internal/media/domain"
)

const uploadURLTTL = 5 * time.Minute

type RequestUpload struct {
	media  domain.MediaRepository
	quotas domain.QuotaRepository
	store  domain.ObjectStore
	bucket string
}

func NewRequestUpload(m domain.MediaRepository, q domain.QuotaRepository, s domain.ObjectStore, bucket string) *RequestUpload {
	return &RequestUpload{media: m, quotas: q, store: s, bucket: bucket}
}

type RequestUploadInput struct {
	OwnerFingerprint string
	SizeBytes        int64
	ContentType      string
}

type RequestUploadOutput struct {
	MediaID   string
	UploadURL string
}

func (uc *RequestUpload) Execute(ctx context.Context, in RequestUploadInput) (*RequestUploadOutput, error) {
	if in.OwnerFingerprint == "" {
		return nil, domain.ErrMissingOwner
	}
	if in.SizeBytes <= 0 {
		return nil, domain.ErrInvalidSize
	}

	quota, err := uc.quotas.Get(ctx, in.OwnerFingerprint)
	if err != nil {
		return nil, err
	}
	if quota.UsedBytes+in.SizeBytes > quota.MaxBytes {
		return nil, domain.ErrQuotaExceeded
	}

	mediaID := uuid.NewString()
	objectKey := fmt.Sprintf("%s/%s", in.OwnerFingerprint, mediaID)

	presignedURL, err := uc.store.PresignedPut(ctx, uc.bucket, objectKey, in.ContentType, uploadURLTTL)
	if err != nil {
		return nil, err
	}

	file := &domain.MediaFile{
		MediaID:          mediaID,
		OwnerFingerprint: in.OwnerFingerprint,
		SizeBytes:        in.SizeBytes,
		ContentType:      in.ContentType,
		Bucket:           uc.bucket,
		ObjectKey:        objectKey,
		Status:           domain.StatusPending,
		CreatedAt:        time.Now(),
	}
	if err := uc.media.Create(ctx, file); err != nil {
		return nil, err
	}

	return &RequestUploadOutput{
		MediaID:   mediaID,
		UploadURL: presignedURL.String(),
	}, nil
}
