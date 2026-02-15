package usecase

import (
	"context"
	"errors"
	"time"

	"github.com/novamsg/backend/internal/presence/domain"
	"github.com/novamsg/backend/pkg/timing"
)

var ErrTooManyIDs = errors.New("too many user IDs, max 100")

type GetStatus struct {
	store domain.PresenceStore
}

func NewGetStatus(store domain.PresenceStore) *GetStatus {
	return &GetStatus{store: store}
}

type GetStatusInput struct {
	UserID string
}

type GetStatusOutput struct {
	Info *domain.PresenceInfo
}

func (uc *GetStatus) Execute(ctx context.Context, in GetStatusInput) (*GetStatusOutput, error) {
	var out *GetStatusOutput
	err := timing.ConstantTime(ctx, 50, 100, func() error {
		info, err := uc.store.Get(ctx, in.UserID)
		if err != nil {
			return err
		}

		if info == nil {
			info = &domain.PresenceInfo{
				UserID:   in.UserID,
				Online:   false,
				LastSeen: time.Time{},
			}
		}

		out = &GetStatusOutput{Info: info}
		return nil
	})
	return out, err
}

type GetBulkStatus struct {
	store domain.PresenceStore
}

func NewGetBulkStatus(store domain.PresenceStore) *GetBulkStatus {
	return &GetBulkStatus{store: store}
}

type GetBulkStatusInput struct {
	UserIDs []string
}

type GetBulkStatusOutput struct {
	Infos []*domain.PresenceInfo
}

func (uc *GetBulkStatus) Execute(ctx context.Context, in GetBulkStatusInput) (*GetBulkStatusOutput, error) {
	if len(in.UserIDs) > 100 {
		return nil, ErrTooManyIDs
	}

	infos, err := uc.store.GetBulk(ctx, in.UserIDs)
	if err != nil {
		return nil, err
	}

	return &GetBulkStatusOutput{Infos: infos}, nil
}
