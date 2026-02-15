package usecase

import (
	"context"
	"fmt"

	"github.com/novamsg/backend/internal/media/domain"
)

type RequestAvatarUpload struct {
	store  domain.ObjectStore
	bucket string
}

func NewRequestAvatarUpload(s domain.ObjectStore, bucket string) *RequestAvatarUpload {
	return &RequestAvatarUpload{store: s, bucket: bucket}
}

type RequestAvatarUploadInput struct {
	Fingerprint string
	ContentType string
}

type RequestAvatarUploadOutput struct {
	UploadURL string
}

func (uc *RequestAvatarUpload) Execute(ctx context.Context, in RequestAvatarUploadInput) (*RequestAvatarUploadOutput, error) {
	if in.Fingerprint == "" {
		return nil, domain.ErrMissingOwner
	}

	objectKey := fmt.Sprintf("avatars/%s", in.Fingerprint)

	presignedURL, err := uc.store.PresignedPut(ctx, uc.bucket, objectKey, in.ContentType, uploadURLTTL)
	if err != nil {
		return nil, err
	}

	return &RequestAvatarUploadOutput{
		UploadURL: presignedURL.String(),
	}, nil
}
