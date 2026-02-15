package usecase

import (
	"context"
	"errors"
	"time"

	"github.com/google/uuid"

	"github.com/novamsg/backend/internal/sfu/domain"
)

var (
	ErrEmptyGroupID = errors.New("group_id is required")
	ErrEmptyCreator = errors.New("creator fingerprint is required")
)

type CreateRoom struct {
	rooms domain.RoomRepository
}

func NewCreateRoom(rooms domain.RoomRepository) *CreateRoom {
	return &CreateRoom{rooms: rooms}
}

type CreateRoomInput struct {
	GroupID   string
	CreatorFp string
	MaxPeers  int
}

type CreateRoomOutput struct {
	RoomID    string
	CreatedAt time.Time
}

func (uc *CreateRoom) Execute(ctx context.Context, in CreateRoomInput) (*CreateRoomOutput, error) {
	if in.GroupID == "" {
		return nil, ErrEmptyGroupID
	}
	if in.CreatorFp == "" {
		return nil, ErrEmptyCreator
	}

	maxPeers := in.MaxPeers
	if maxPeers <= 0 || maxPeers > domain.DefaultMaxPeers {
		maxPeers = domain.DefaultMaxPeers
	}

	now := time.Now()
	room := &domain.Room{
		ID:        uuid.NewString(),
		GroupID:   in.GroupID,
		CreatorFp: in.CreatorFp,
		CreatedAt: now,
		MaxPeers:  maxPeers,
	}

	if err := uc.rooms.Create(ctx, room); err != nil {
		return nil, err
	}

	return &CreateRoomOutput{
		RoomID:    room.ID,
		CreatedAt: now,
	}, nil
}
