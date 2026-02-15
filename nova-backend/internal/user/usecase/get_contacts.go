package usecase

import (
	"context"

	"github.com/novamsg/backend/internal/user/domain"
)

type GetContacts struct {
	contacts domain.ContactRepository
}

func NewGetContacts(contacts domain.ContactRepository) *GetContacts {
	return &GetContacts{contacts: contacts}
}

func (uc *GetContacts) Execute(ctx context.Context, ownerID string) ([]*domain.Contact, error) {
	return uc.contacts.GetAll(ctx, ownerID)
}
