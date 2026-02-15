package usecase

import (
	"context"
	"errors"
	"time"

	"github.com/novamsg/backend/internal/sfu/domain"
)

var (
	ErrRoomNotFound = errors.New("room not found")
	ErrRoomFull     = errors.New("room is full")
	ErrEmptyFp      = errors.New("fingerprint is required")
)

type JoinRoom struct {
	rooms domain.RoomRepository
}

func NewJoinRoom(rooms domain.RoomRepository) *JoinRoom {
	return &JoinRoom{rooms: rooms}
}

type JoinRoomInput struct {
	RoomID      string
	Fingerprint string
}

type JoinRoomOutput struct {
	Room         *domain.Room
	Participants []*domain.RoomParticipant
}

func (uc *JoinRoom) Execute(ctx context.Context, in JoinRoomInput) (*JoinRoomOutput, error) {
	if in.RoomID == "" {
		return nil, ErrRoomNotFound
	}
	if in.Fingerprint == "" {
		return nil, ErrEmptyFp
	}

	room, err := uc.rooms.Get(ctx, in.RoomID)
	if err != nil {
		return nil, ErrRoomNotFound
	}

	count, err := uc.rooms.ParticipantCount(ctx, in.RoomID)
	if err != nil {
		return nil, err
	}
	if count >= room.MaxPeers {
		return nil, ErrRoomFull
	}

	participant := &domain.RoomParticipant{
		Fingerprint: in.Fingerprint,
		JoinedAt:    time.Now(),
		Muted:       false,
	}

	if err := uc.rooms.AddParticipant(ctx, in.RoomID, participant); err != nil {
		return nil, err
	}

	participants, err := uc.rooms.ListParticipants(ctx, in.RoomID)
	if err != nil {
		return nil, err
	}

	return &JoinRoomOutput{
		Room:         room,
		Participants: participants,
	}, nil
}
