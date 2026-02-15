package usecase

import (
	"context"
	"errors"
	"time"

	"github.com/novamsg/backend/internal/user/domain"
)

var (
	ErrEmptyFingerprint = errors.New("fingerprint is required")
	ErrSelfContact      = errors.New("cannot add yourself as contact")
)

type AddContact struct {
	contacts domain.ContactRepository
}

func NewAddContact(contacts domain.ContactRepository) *AddContact {
	return &AddContact{contacts: contacts}
}

type AddContactInput struct {
	OwnerID     string
	Fingerprint string
	DisplayName string
	PublicKey   string
	AvatarURL   string
	Verified    bool
}

func (uc *AddContact) Execute(ctx context.Context, in AddContactInput) error {
	if in.Fingerprint == "" {
		return ErrEmptyFingerprint
	}
	if in.OwnerID == in.Fingerprint {
		return ErrSelfContact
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
