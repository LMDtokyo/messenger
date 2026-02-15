package usecase

import (
	"context"

	"github.com/novamsg/backend/internal/group/domain"
)

type UpdateGroup struct {
	groups  domain.GroupRepository
	members domain.MemberRepository
}

func NewUpdateGroup(groups domain.GroupRepository, members domain.MemberRepository) *UpdateGroup {
	return &UpdateGroup{groups: groups, members: members}
}

type UpdateGroupInput struct {
	GroupID     string
	Fingerprint string
	Name        string
	Description string
	MaxMembers  int
}

func (uc *UpdateGroup) Execute(ctx context.Context, in UpdateGroupInput) (*domain.Group, error) {
	if in.GroupID == "" {
		return nil, ErrEmptyGroupID
	}

	role, err := uc.members.GetRole(ctx, in.GroupID, in.Fingerprint)
	if err != nil {
		return nil, err
	}
	if !role.CanManageMembers() {
		return nil, ErrNotAuthorized
	}

	group, err := uc.groups.GetByID(ctx, in.GroupID)
	if err != nil {
		return nil, err
	}
	if group == nil {
		return nil, ErrGroupNotFound
	}

	if in.Name != "" {
		group.Name = in.Name
	}
	if in.Description != "" {
		group.Description = in.Description
	}
	if in.MaxMembers > 0 {
		group.MaxMembers = in.MaxMembers
	}

	if err := uc.groups.Update(ctx, group); err != nil {
		return nil, err
	}
	return group, nil
}
