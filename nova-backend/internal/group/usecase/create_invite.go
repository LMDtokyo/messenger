package usecase

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"time"

	"github.com/novamsg/backend/internal/group/domain"
)

type CreateInvite struct {
	members domain.MemberRepository
	invites domain.InviteRepository
}

func NewCreateInvite(members domain.MemberRepository, invites domain.InviteRepository) *CreateInvite {
	return &CreateInvite{members: members, invites: invites}
}

type CreateInviteInput struct {
	GroupID        string
	CallerFP       string
	ExpiresAt      time.Time
	IncludeHistory bool
	HistoryCount   int
}

type CreateInviteOutput struct {
	Invite *domain.GroupInvite
}

func (uc *CreateInvite) Execute(ctx context.Context, in CreateInviteInput) (*CreateInviteOutput, error) {
	if in.GroupID == "" {
		return nil, ErrEmptyGroupID
	}

	role, err := uc.members.GetRole(ctx, in.GroupID, in.CallerFP)
	if err != nil {
		return nil, err
	}
	if !role.CanManageMembers() {
		return nil, ErrNotAuthorized
	}

	if in.ExpiresAt.IsZero() {
		in.ExpiresAt = time.Now().Add(7 * 24 * time.Hour)
	}
	if in.HistoryCount <= 0 {
		in.HistoryCount = 100
	}

	b := make([]byte, 16)
	rand.Read(b)
	inviteID := hex.EncodeToString(b)

	invite := &domain.GroupInvite{
		ID:             inviteID,
		GroupID:        in.GroupID,
		CreatedBy:      in.CallerFP,
		ExpiresAt:      in.ExpiresAt,
		IncludeHistory: in.IncludeHistory,
		HistoryCount:   in.HistoryCount,
		CreatedAt:      time.Now(),
	}

	if err := uc.invites.Create(ctx, invite); err != nil {
		return nil, err
	}

	return &CreateInviteOutput{Invite: invite}, nil
}
