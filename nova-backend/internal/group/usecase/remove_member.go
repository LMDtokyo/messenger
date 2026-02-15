package usecase

import (
	"context"

	"github.com/novamsg/backend/internal/group/domain"
)

type RemoveMember struct {
	members domain.MemberRepository
}

func NewRemoveMember(members domain.MemberRepository) *RemoveMember {
	return &RemoveMember{members: members}
}

type RemoveMemberInput struct {
	GroupID     string
	CallerFP    string
	Fingerprint string
}

func (uc *RemoveMember) Execute(ctx context.Context, in RemoveMemberInput) error {
	if in.GroupID == "" {
		return ErrEmptyGroupID
	}
	if in.Fingerprint == "" {
		return ErrEmptyFingerprint
	}

	callerRole, err := uc.members.GetRole(ctx, in.GroupID, in.CallerFP)
	if err != nil {
		return err
	}
	if !callerRole.CanManageMembers() {
		return ErrNotAuthorized
	}

	targetRole, err := uc.members.GetRole(ctx, in.GroupID, in.Fingerprint)
	if err != nil {
		return err
	}
	if targetRole == 0 {
		return ErrNotMember
	}

	if targetRole.IsAdmin() {
		if err := ensureNotLastAdmin(ctx, uc.members, in.GroupID); err != nil {
			return err
		}
	}

	return uc.members.Remove(ctx, in.GroupID, in.Fingerprint)
}

func ensureNotLastAdmin(ctx context.Context, members domain.MemberRepository, groupID string) error {
	all, err := members.GetByGroup(ctx, groupID)
	if err != nil {
		return err
	}
	adminCount := 0
	for _, m := range all {
		if m.Role.IsAdmin() {
			adminCount++
		}
	}
	if adminCount <= 1 {
		return ErrLastAdmin
	}
	return nil
}
