package usecase

import (
	"context"
	"time"

	"github.com/novamsg/backend/internal/presence/domain"
)

const (
	onlineTTL  = 5 * time.Minute
	offlineTTL = 7 * 24 * time.Hour
)

type SetStatus struct {
	store domain.PresenceStore
}

func NewSetStatus(store domain.PresenceStore) *SetStatus {
	return &SetStatus{store: store}
}

type SetStatusInput struct {
	UserID    string
	Online    bool
	GatewayID string
}

func (uc *SetStatus) Execute(ctx context.Context, in SetStatusInput) error {
	info := &domain.PresenceInfo{
		UserID:    in.UserID,
		Online:    in.Online,
		LastSeen:  time.Now(),
		GatewayID: in.GatewayID,
	}

	ttl := offlineTTL
	if in.Online {
		ttl = onlineTTL
	}

	return uc.store.Set(ctx, info, ttl)
}
