package usecase

import (
	"context"
	"time"

	"github.com/novamsg/backend/internal/media/domain"
)

const downloadURLTTL = time.Hour

type RequestDownload struct {
	media domain.MediaRepository
	store domain.ObjectStore
}

func NewRequestDownload(m domain.MediaRepository, s domain.ObjectStore) *RequestDownload {
	return &RequestDownload{media: m, store: s}
}

type RequestDownloadInput struct {
	MediaID string
}

type RequestDownloadOutput struct {
	DownloadURL string
}

func (uc *RequestDownload) Execute(ctx context.Context, in RequestDownloadInput) (*RequestDownloadOutput, error) {
	if in.MediaID == "" {
		return nil, domain.ErrMissingMediaID
	}

	file, err := uc.media.GetByID(ctx, in.MediaID)
	if err != nil {
		return nil, err
	}
	if file == nil {
		return nil, domain.ErrMediaNotFound
	}
	if file.Status != domain.StatusConfirmed {
		return nil, domain.ErrNotConfirmed
	}

	presignedURL, err := uc.store.PresignedGet(ctx, file.Bucket, file.ObjectKey, downloadURLTTL)
	if err != nil {
		return nil, err
	}

	return &RequestDownloadOutput{
		DownloadURL: presignedURL.String(),
	}, nil
}
