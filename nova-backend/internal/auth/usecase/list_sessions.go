package usecase

import (
	"context"

	"github.com/novamsg/backend/internal/auth/domain"
)

type ListSessions struct {
	sessions domain.SessionRepository
}

func NewListSessions(sessions domain.SessionRepository) *ListSessions {
	return &ListSessions{sessions: sessions}
}

type SessionInfo struct {
	DeviceID    string
	DeviceName  string
	ConnectedAt int64
}

func (uc *ListSessions) Execute(ctx context.Context, userID string) ([]SessionInfo, error) {
	sessions, err := uc.sessions.ListByUserID(ctx, userID)
	if err != nil {
		return nil, err
	}

	out := make([]SessionInfo, len(sessions))
	for i, s := range sessions {
		out[i] = SessionInfo{
			DeviceID:    s.DeviceID,
			DeviceName:  s.DeviceName,
			ConnectedAt: s.CreatedAt.Unix(),
		}
	}
	return out, nil
}
