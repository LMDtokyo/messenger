package usecase

import (
	"context"

	"github.com/novamsg/backend/internal/group/domain"
)

type RevokeInvite struct {
	members domain.MemberRepository
	invites domain.InviteRepository
}

func NewRevokeInvite(members domain.MemberRepository, invites domain.InviteRepository) *RevokeInvite {
	return &RevokeInvite{members: members, invites: invites}
}

type RevokeInviteInput struct {
	InviteID string
	CallerFP string
}

func (uc *RevokeInvite) Execute(ctx context.Context, in RevokeInviteInput) error {
	if in.InviteID == "" {
		return ErrEmptyInviteID
	}

	invite, err := uc.invites.GetByID(ctx, in.InviteID)
	if err != nil {
		return err
	}
	if invite == nil {
		return ErrInviteNotFound
	}

	role, err := uc.members.GetRole(ctx, invite.GroupID, in.CallerFP)
	if err != nil {
		return err
	}
	if !role.CanManageMembers() {
		return ErrNotAuthorized
	}

	return uc.invites.Delete(ctx, in.InviteID)
}
