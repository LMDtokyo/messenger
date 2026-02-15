package usecase

import (
	"context"

	"github.com/novamsg/backend/internal/media/domain"
)

type DeleteMedia struct {
	media  domain.MediaRepository
	quotas domain.QuotaRepository
	store  domain.ObjectStore
}

func NewDeleteMedia(m domain.MediaRepository, q domain.QuotaRepository, s domain.ObjectStore) *DeleteMedia {
	return &DeleteMedia{media: m, quotas: q, store: s}
}

type DeleteMediaInput struct {
	MediaID          string
	OwnerFingerprint string
}

func (uc *DeleteMedia) Execute(ctx context.Context, in DeleteMediaInput) error {
	if in.MediaID == "" {
		return domain.ErrMissingMediaID
	}
	if in.OwnerFingerprint == "" {
		return domain.ErrMissingOwner
	}

	file, err := uc.media.GetByID(ctx, in.MediaID)
	if err != nil {
		return err
	}
	if file == nil {
		return domain.ErrMediaNotFound
	}
	if file.OwnerFingerprint != in.OwnerFingerprint {
		return domain.ErrNotOwner
	}

	if err := uc.store.Remove(ctx, file.Bucket, file.ObjectKey); err != nil {
		return err
	}

	if err := uc.media.Delete(ctx, in.MediaID); err != nil {
		return err
	}

	if file.Status == domain.StatusConfirmed {
		if err := uc.quotas.DecrementUsed(ctx, in.OwnerFingerprint, file.SizeBytes); err != nil {
			return err
		}
	}

	return nil
}
