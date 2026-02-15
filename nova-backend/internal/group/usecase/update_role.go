package usecase

import (
	"context"

	"github.com/novamsg/backend/internal/group/domain"
)

type UpdateRole struct {
	members domain.MemberRepository
}

func NewUpdateRole(members domain.MemberRepository) *UpdateRole {
	return &UpdateRole{members: members}
}

type UpdateRoleInput struct {
	GroupID     string
	CallerFP    string
	Fingerprint string
	Role        domain.MemberRole
}

func (uc *UpdateRole) Execute(ctx context.Context, in UpdateRoleInput) error {
	if in.GroupID == "" {
		return ErrEmptyGroupID
	}

	callerRole, err := uc.members.GetRole(ctx, in.GroupID, in.CallerFP)
	if err != nil {
		return err
	}
	if !callerRole.IsAdmin() {
		return ErrNotAdmin
	}

	targetRole, err := uc.members.GetRole(ctx, in.GroupID, in.Fingerprint)
	if err != nil {
		return err
	}
	if targetRole == 0 {
		return ErrNotMember
	}

	if targetRole.IsAdmin() && !in.Role.IsAdmin() {
		if err := ensureNotLastAdmin(ctx, uc.members, in.GroupID); err != nil {
			return err
		}
	}

	return uc.members.UpdateRole(ctx, in.GroupID, in.Fingerprint, in.Role)
}
