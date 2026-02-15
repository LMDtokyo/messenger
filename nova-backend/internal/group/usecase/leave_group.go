package usecase

import (
	"context"

	"github.com/novamsg/backend/internal/group/domain"
)

type LeaveGroup struct {
	members domain.MemberRepository
}

func NewLeaveGroup(members domain.MemberRepository) *LeaveGroup {
	return &LeaveGroup{members: members}
}

type LeaveGroupInput struct {
	GroupID     string
	Fingerprint string
}

func (uc *LeaveGroup) Execute(ctx context.Context, in LeaveGroupInput) error {
	if in.GroupID == "" {
		return ErrEmptyGroupID
	}

	role, err := uc.members.GetRole(ctx, in.GroupID, in.Fingerprint)
	if err != nil {
		return err
	}
	if role == 0 {
		return ErrNotMember
	}

	if role.IsAdmin() {
		if err := ensureNotLastAdmin(ctx, uc.members, in.GroupID); err != nil {
			return err
		}
	}

	return uc.members.Remove(ctx, in.GroupID, in.Fingerprint)
}
