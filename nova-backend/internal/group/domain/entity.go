package domain

import "time"

type MemberRole int

const (
	RoleAdmin     MemberRole = 1
	RoleModerator MemberRole = 2
	RoleMember    MemberRole = 3
)

type Group struct {
	ID                 string
	Name               string
	Description        string
	CreatorFingerprint string
	MaxMembers         int
	CreatedAt          time.Time
}

type GroupMember struct {
	GroupID     string
	Fingerprint string
	Role        MemberRole
	JoinedAt    time.Time
}

type GroupInvite struct {
	ID             string
	GroupID        string
	CreatedBy      string
	ExpiresAt      time.Time
	IncludeHistory bool
	HistoryCount   int
	CreatedAt      time.Time
}

func (r MemberRole) CanManageMembers() bool {
	return r == RoleAdmin || r == RoleModerator
}

func (r MemberRole) IsAdmin() bool {
	return r == RoleAdmin
}
