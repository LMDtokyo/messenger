package usecase

import (
	"context"
	"time"

	"github.com/novamsg/backend/internal/group/domain"
)

type AddMember struct {
	groups  domain.GroupRepository
	members domain.MemberRepository
}

func NewAddMember(groups domain.GroupRepository, members domain.MemberRepository) *AddMember {
	return &AddMember{groups: groups, members: members}
}

type AddMemberInput struct {
	GroupID        string
	CallerFP       string
	Fingerprint    string
	Role           domain.MemberRole
}

func (uc *AddMember) Execute(ctx context.Context, in AddMemberInput) error {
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

	existing, err := uc.members.GetRole(ctx, in.GroupID, in.Fingerprint)
	if err != nil {
		return err
	}
	if existing != 0 {
		return ErrAlreadyMember
	}

	group, err := uc.groups.GetByID(ctx, in.GroupID)
	if err != nil {
		return err
	}
	if group == nil {
		return ErrGroupNotFound
	}

	count, err := uc.members.Count(ctx, in.GroupID)
	if err != nil {
		return err
	}
	if count >= group.MaxMembers {
		return ErrGroupFull
	}

	role := in.Role
	if role == 0 {
		role = domain.RoleMember
	}

	return uc.members.Add(ctx, &domain.GroupMember{
		GroupID:     in.GroupID,
		Fingerprint: in.Fingerprint,
		Role:        role,
		JoinedAt:    time.Now(),
	})
}
