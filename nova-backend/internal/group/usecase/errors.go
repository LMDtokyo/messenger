package usecase

import "errors"

var (
	ErrEmptyGroupID     = errors.New("group_id is required")
	ErrEmptyName        = errors.New("group name is required")
	ErrEmptyFingerprint = errors.New("fingerprint is required")
	ErrEmptyInviteID    = errors.New("invite_id is required")
	ErrGroupNotFound    = errors.New("group not found")
	ErrNotMember        = errors.New("not a member of this group")
	ErrNotAdmin         = errors.New("admin role required")
	ErrNotAuthorized    = errors.New("insufficient permissions")
	ErrGroupFull        = errors.New("group has reached max members")
	ErrLastAdmin        = errors.New("cannot remove or leave: last admin")
	ErrInviteNotFound   = errors.New("invite not found")
	ErrInviteExpired    = errors.New("invite has expired")
	ErrAlreadyMember    = errors.New("already a member")
)
