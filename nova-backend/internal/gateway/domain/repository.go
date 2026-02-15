package domain

import "context"

type SessionRegistry interface {
	Register(ctx context.Context, userID string, session *ActiveSession) error
	Unregister(ctx context.Context, userID, deviceID string) error
	GetSessions(ctx context.Context, userID string) ([]*ActiveSession, error)
}
