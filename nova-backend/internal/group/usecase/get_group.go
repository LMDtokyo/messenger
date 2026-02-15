package usecase

import (
	"context"

	"github.com/novamsg/backend/internal/group/domain"
)

type GetGroup struct {
	groups  domain.GroupRepository
	members domain.MemberRepository
}

func NewGetGroup(groups domain.GroupRepository, members domain.MemberRepository) *GetGroup {
	return &GetGroup{groups: groups, members: members}
}

type GetGroupInput struct {
	GroupID string
}

type GetGroupOutput struct {
	Group       *domain.Group
	MemberCount int
}

func (uc *GetGroup) Execute(ctx context.Context, in GetGroupInput) (*GetGroupOutput, error) {
	if in.GroupID == "" {
		return nil, ErrEmptyGroupID
	}

	group, err := uc.groups.GetByID(ctx, in.GroupID)
	if err != nil {
		return nil, err
	}
	if group == nil {
		return nil, ErrGroupNotFound
	}

	count, err := uc.members.Count(ctx, in.GroupID)
	if err != nil {
		return nil, err
	}

	return &GetGroupOutput{Group: group, MemberCount: count}, nil
}
