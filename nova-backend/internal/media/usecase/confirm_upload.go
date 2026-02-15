package usecase

import (
	"context"

	"github.com/novamsg/backend/internal/media/domain"
)

type ConfirmUpload struct {
	media  domain.MediaRepository
	quotas domain.QuotaRepository
	store  domain.ObjectStore
}

func NewConfirmUpload(m domain.MediaRepository, q domain.QuotaRepository, s domain.ObjectStore) *ConfirmUpload {
	return &ConfirmUpload{media: m, quotas: q, store: s}
}

type ConfirmUploadInput struct {
	MediaID          string
	OwnerFingerprint string
	EncryptedHash    []byte
}

func (uc *ConfirmUpload) Execute(ctx context.Context, in ConfirmUploadInput) (*domain.MediaFile, error) {
	if in.MediaID == "" {
		return nil, domain.ErrMissingMediaID
	}
	if in.OwnerFingerprint == "" {
		return nil, domain.ErrMissingOwner
	}

	file, err := uc.media.GetByID(ctx, in.MediaID)
	if err != nil {
		return nil, err
	}
	if file == nil {
		return nil, domain.ErrMediaNotFound
	}
	if file.OwnerFingerprint != in.OwnerFingerprint {
		return nil, domain.ErrNotOwner
	}
	if file.Status == domain.StatusConfirmed {
		return nil, domain.ErrAlreadyConfirmed
	}

	actualSize, err := uc.store.Stat(ctx, file.Bucket, file.ObjectKey)
	if err != nil {
		return nil, err
	}

	if err := uc.media.Confirm(ctx, in.MediaID, in.EncryptedHash, actualSize); err != nil {
		return nil, err
	}

	if err := uc.quotas.IncrementUsed(ctx, in.OwnerFingerprint, actualSize); err != nil {
		return nil, err
	}

	file.EncryptedHash = in.EncryptedHash
	file.SizeBytes = actualSize
	file.Status = domain.StatusConfirmed

	return file, nil
}
