package usecase

import (
	"context"
	"time"

	"github.com/novamsg/backend/internal/user/domain"
)

type SyncContacts struct {
	contacts domain.ContactRepository
}

func NewSyncContacts(contacts domain.ContactRepository) *SyncContacts {
	return &SyncContacts{contacts: contacts}
}

type SyncContactsInput struct {
	OwnerID       string
	LastSyncEpoch int64
}

type SyncContactsOutput struct {
	Updated             []*domain.Contact
	DeletedFingerprints []string
	ServerTimestamp      int64
}

func (uc *SyncContacts) Execute(ctx context.Context, in SyncContactsInput) (*SyncContactsOutput, error) {
	since := time.Unix(in.LastSyncEpoch, 0)
	if in.LastSyncEpoch == 0 {
		since = time.Time{}
	}

	all, err := uc.contacts.GetUpdatedSince(ctx, in.OwnerID, since)
	if err != nil {
		return nil, err
	}

	var updated []*domain.Contact
	var deleted []string

	for _, c := range all {
		if c.Deleted {
			deleted = append(deleted, c.Fingerprint)
		} else {
			updated = append(updated, c)
		}
	}

	return &SyncContactsOutput{
		Updated:             updated,
		DeletedFingerprints: deleted,
		ServerTimestamp:      time.Now().Unix(),
	}, nil
}
