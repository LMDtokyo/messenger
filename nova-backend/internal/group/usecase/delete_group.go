package usecase

import (
	"context"

	"github.com/novamsg/backend/internal/group/domain"
)

type DeleteGroup struct {
	groups  domain.GroupRepository
	members domain.MemberRepository
}

func NewDeleteGroup(groups domain.GroupRepository, members domain.MemberRepository) *DeleteGroup {
	return &DeleteGroup{groups: groups, members: members}
}

type DeleteGroupInput struct {
	GroupID     string
	Fingerprint string
}

func (uc *DeleteGroup) Execute(ctx context.Context, in DeleteGroupInput) error {
	if in.GroupID == "" {
		return ErrEmptyGroupID
	}

	role, err := uc.members.GetRole(ctx, in.GroupID, in.Fingerprint)
	if err != nil {
		return err
	}
	if !role.IsAdmin() {
		return ErrNotAdmin
	}

	return uc.groups.Delete(ctx, in.GroupID)
}
