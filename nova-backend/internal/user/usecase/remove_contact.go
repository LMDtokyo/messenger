package usecase

import (
	"context"

	"github.com/novamsg/backend/internal/user/domain"
)

type RemoveContact struct {
	contacts domain.ContactRepository
}

func NewRemoveContact(contacts domain.ContactRepository) *RemoveContact {
	return &RemoveContact{contacts: contacts}
}

type RemoveContactInput struct {
	OwnerID     string
	Fingerprint string
}

func (uc *RemoveContact) Execute(ctx context.Context, in RemoveContactInput) error {
	if in.Fingerprint == "" {
		return ErrEmptyFingerprint
	}
	return uc.contacts.Delete(ctx, in.OwnerID, in.Fingerprint)
}
