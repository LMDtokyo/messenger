package domain

import "context"

type GroupRepository interface {
	Create(ctx context.Context, group *Group) error
	GetByID(ctx context.Context, id string) (*Group, error)
	Update(ctx context.Context, group *Group) error
	Delete(ctx context.Context, id string) error
	ListByMember(ctx context.Context, fingerprint string, limit int) ([]*Group, error)
}

type MemberRepository interface {
	Add(ctx context.Context, member *GroupMember) error
	Remove(ctx context.Context, groupID, fingerprint string) error
	GetByGroup(ctx context.Context, groupID string) ([]*GroupMember, error)
	GetRole(ctx context.Context, groupID, fingerprint string) (MemberRole, error)
	UpdateRole(ctx context.Context, groupID, fingerprint string, role MemberRole) error
	Count(ctx context.Context, groupID string) (int, error)
}

type InviteRepository interface {
	Create(ctx context.Context, invite *GroupInvite) error
	GetByID(ctx context.Context, id string) (*GroupInvite, error)
	Delete(ctx context.Context, id string) error
}
