package usecase

import (
	"context"

	"github.com/novamsg/backend/internal/group/domain"
)

type ListGroups struct {
	groups domain.GroupRepository
}

func NewListGroups(groups domain.GroupRepository) *ListGroups {
	return &ListGroups{groups: groups}
}

type ListGroupsInput struct {
	Fingerprint string
	Limit       int
}

type ListGroupsOutput struct {
	Groups []*domain.Group
}

func (uc *ListGroups) Execute(ctx context.Context, in ListGroupsInput) (*ListGroupsOutput, error) {
	if in.Fingerprint == "" {
		return nil, ErrEmptyFingerprint
	}
	if in.Limit <= 0 || in.Limit > 200 {
		in.Limit = 50
	}

	groups, err := uc.groups.ListByMember(ctx, in.Fingerprint, in.Limit)
	if err != nil {
		return nil, err
	}

	return &ListGroupsOutput{Groups: groups}, nil
}
