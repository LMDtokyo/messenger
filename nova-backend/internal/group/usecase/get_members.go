package usecase

import (
	"context"

	"github.com/novamsg/backend/internal/group/domain"
)

type GetMembers struct {
	members domain.MemberRepository
}

func NewGetMembers(members domain.MemberRepository) *GetMembers {
	return &GetMembers{members: members}
}

type GetMembersInput struct {
	GroupID string
}

type GetMembersOutput struct {
	Members []*domain.GroupMember
}

func (uc *GetMembers) Execute(ctx context.Context, in GetMembersInput) (*GetMembersOutput, error) {
	if in.GroupID == "" {
		return nil, ErrEmptyGroupID
	}

	members, err := uc.members.GetByGroup(ctx, in.GroupID)
	if err != nil {
		return nil, err
	}

	return &GetMembersOutput{Members: members}, nil
}
