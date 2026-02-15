package usecase

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"time"

	"github.com/novamsg/backend/internal/group/domain"
)

type CreateGroup struct {
	groups  domain.GroupRepository
	members domain.MemberRepository
}

func NewCreateGroup(groups domain.GroupRepository, members domain.MemberRepository) *CreateGroup {
	return &CreateGroup{groups: groups, members: members}
}

type CreateGroupInput struct {
	Name               string
	Description        string
	MaxMembers         int
	CreatorFingerprint string
	InitialMembers     []string
}

type CreateGroupOutput struct {
	Group       *domain.Group
	MemberCount int
}

func (uc *CreateGroup) Execute(ctx context.Context, in CreateGroupInput) (*CreateGroupOutput, error) {
	if in.Name == "" {
		return nil, ErrEmptyName
	}
	if in.CreatorFingerprint == "" {
		return nil, ErrEmptyFingerprint
	}
	if in.MaxMembers <= 0 {
		in.MaxMembers = 200
	}

	id := generateID()
	now := time.Now()

	group := &domain.Group{
		ID:                 id,
		Name:               in.Name,
		Description:        in.Description,
		CreatorFingerprint: in.CreatorFingerprint,
		MaxMembers:         in.MaxMembers,
		CreatedAt:          now,
	}

	if err := uc.groups.Create(ctx, group); err != nil {
		return nil, err
	}

	if err := uc.members.Add(ctx, &domain.GroupMember{
		GroupID:     id,
		Fingerprint: in.CreatorFingerprint,
		Role:        domain.RoleAdmin,
		JoinedAt:    now,
	}); err != nil {
		return nil, err
	}

	count := 1
	for _, fp := range in.InitialMembers {
		if fp == in.CreatorFingerprint || fp == "" {
			continue
		}
		if count >= in.MaxMembers {
			break
		}
		_ = uc.members.Add(ctx, &domain.GroupMember{
			GroupID:     id,
			Fingerprint: fp,
			Role:        domain.RoleMember,
			JoinedAt:    now,
		})
		count++
	}

	return &CreateGroupOutput{Group: group, MemberCount: count}, nil
}

func generateID() string {
	b := make([]byte, 16)
	rand.Read(b)
	return hex.EncodeToString(b)
}
