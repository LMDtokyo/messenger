package usecase

import (
	"context"

	"github.com/novamsg/backend/internal/sfu/domain"
)

type LeaveRoom struct {
	rooms domain.RoomRepository
}

func NewLeaveRoom(rooms domain.RoomRepository) *LeaveRoom {
	return &LeaveRoom{rooms: rooms}
}

type LeaveRoomInput struct {
	RoomID      string
	Fingerprint string
}

type LeaveRoomOutput struct {
	RoomDeleted    bool
	RemainingPeers int
}

func (uc *LeaveRoom) Execute(ctx context.Context, in LeaveRoomInput) (*LeaveRoomOutput, error) {
	if in.RoomID == "" || in.Fingerprint == "" {
		return nil, ErrEmptyFp
	}

	if err := uc.rooms.RemoveParticipant(ctx, in.RoomID, in.Fingerprint); err != nil {
		return nil, err
	}

	count, err := uc.rooms.ParticipantCount(ctx, in.RoomID)
	if err != nil {
		return nil, err
	}

	if count == 0 {
		_ = uc.rooms.Delete(ctx, in.RoomID)
		return &LeaveRoomOutput{RoomDeleted: true, RemainingPeers: 0}, nil
	}

	return &LeaveRoomOutput{RoomDeleted: false, RemainingPeers: count}, nil
}
