package usecase

import (
	"context"
	"time"

	"github.com/novamsg/backend/internal/group/domain"
)

type JoinByInvite struct {
	groups  domain.GroupRepository
	members domain.MemberRepository
	invites domain.InviteRepository
}

func NewJoinByInvite(groups domain.GroupRepository, members domain.MemberRepository, invites domain.InviteRepository) *JoinByInvite {
	return &JoinByInvite{groups: groups, members: members, invites: invites}
}

type JoinByInviteInput struct {
	InviteID    string
	Fingerprint string
}

type JoinByInviteOutput struct {
	Group          *domain.Group
	IncludeHistory bool
	HistoryCount   int
	JoinedAt       time.Time
}

func (uc *JoinByInvite) Execute(ctx context.Context, in JoinByInviteInput) (*JoinByInviteOutput, error) {
	if in.InviteID == "" {
		return nil, ErrEmptyInviteID
	}
	if in.Fingerprint == "" {
		return nil, ErrEmptyFingerprint
	}

	invite, err := uc.invites.GetByID(ctx, in.InviteID)
	if err != nil {
		return nil, err
	}
	if invite == nil {
		return nil, ErrInviteNotFound
	}

	if time.Now().After(invite.ExpiresAt) {
		return nil, ErrInviteExpired
	}

	existing, err := uc.members.GetRole(ctx, invite.GroupID, in.Fingerprint)
	if err != nil {
		return nil, err
	}
	if existing != 0 {
		return nil, ErrAlreadyMember
	}

	group, err := uc.groups.GetByID(ctx, invite.GroupID)
	if err != nil {
		return nil, err
	}
	if group == nil {
		return nil, ErrGroupNotFound
	}

	count, err := uc.members.Count(ctx, invite.GroupID)
	if err != nil {
		return nil, err
	}
	if count >= group.MaxMembers {
		return nil, ErrGroupFull
	}

	joinedAt := time.Now()
	if err := uc.members.Add(ctx, &domain.GroupMember{
		GroupID:     invite.GroupID,
		Fingerprint: in.Fingerprint,
		Role:        domain.RoleMember,
		JoinedAt:    joinedAt,
	}); err != nil {
		return nil, err
	}

	return &JoinByInviteOutput{
		Group:          group,
		IncludeHistory: invite.IncludeHistory,
		HistoryCount:   invite.HistoryCount,
		JoinedAt:       joinedAt,
	}, nil
}
