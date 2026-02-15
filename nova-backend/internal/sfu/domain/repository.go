package domain

import "context"

type RoomRepository interface {
	Create(ctx context.Context, room *Room) error
	Get(ctx context.Context, roomID string) (*Room, error)
	AddParticipant(ctx context.Context, roomID string, p *RoomParticipant) error
	RemoveParticipant(ctx context.Context, roomID, fingerprint string) error
	ListParticipants(ctx context.Context, roomID string) ([]*RoomParticipant, error)
	ParticipantCount(ctx context.Context, roomID string) (int, error)
	Delete(ctx context.Context, roomID string) error
}
