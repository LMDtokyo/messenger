package usecase

import (
	"context"
	"time"

	"github.com/novamsg/backend/internal/user/domain"
)

type UpdateContact struct {
	contacts domain.ContactRepository
}

func NewUpdateContact(contacts domain.ContactRepository) *UpdateContact {
	return &UpdateContact{contacts: contacts}
}

type UpdateContactInput struct {
	OwnerID     string
	Fingerprint string
	DisplayName string
	PublicKey   string
	AvatarURL   string
	Verified    bool
}

func (uc *UpdateContact) Execute(ctx context.Context, in UpdateContactInput) error {
	if in.Fingerprint == "" {
		return ErrEmptyFingerprint
	}

	return uc.contacts.Upsert(ctx, &domain.Contact{
		OwnerID:     in.OwnerID,
		Fingerprint: in.Fingerprint,
		DisplayName: in.DisplayName,
		PublicKey:   in.PublicKey,
		AvatarURL:   in.AvatarURL,
		AddedAt:     time.Now(),
		Verified:    in.Verified,
	})
}
