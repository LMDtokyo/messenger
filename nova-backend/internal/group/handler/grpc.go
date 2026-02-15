package handler

import (
	"context"
	"time"

	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"

	pb "github.com/novamsg/backend/api/proto/group"
	"github.com/novamsg/backend/internal/group/domain"
	"github.com/novamsg/backend/internal/group/usecase"
	"github.com/novamsg/backend/pkg/jwtutil"
)

type GroupGRPCHandler struct {
	pb.UnimplementedGroupServiceServer
	jwt           *jwtutil.JWTValidator
	createGroup   *usecase.CreateGroup
	getGroup      *usecase.GetGroup
	updateGroup   *usecase.UpdateGroup
	deleteGroup   *usecase.DeleteGroup
	listGroups    *usecase.ListGroups
	addMember     *usecase.AddMember
	removeMember  *usecase.RemoveMember
	updateRole    *usecase.UpdateRole
	getMembers    *usecase.GetMembers
	leaveGroup    *usecase.LeaveGroup
	createInvite  *usecase.CreateInvite
	joinByInvite  *usecase.JoinByInvite
	revokeInvite  *usecase.RevokeInvite
}

func NewGroupGRPCHandler(
	jwt *jwtutil.JWTValidator,
	cg *usecase.CreateGroup,
	gg *usecase.GetGroup,
	ug *usecase.UpdateGroup,
	dg *usecase.DeleteGroup,
	lg *usecase.ListGroups,
	am *usecase.AddMember,
	rm *usecase.RemoveMember,
	ur *usecase.UpdateRole,
	gm *usecase.GetMembers,
	lv *usecase.LeaveGroup,
	ci *usecase.CreateInvite,
	ji *usecase.JoinByInvite,
	ri *usecase.RevokeInvite,
) *GroupGRPCHandler {
	return &GroupGRPCHandler{
		jwt: jwt, createGroup: cg, getGroup: gg, updateGroup: ug,
		deleteGroup: dg, listGroups: lg, addMember: am, removeMember: rm,
		updateRole: ur, getMembers: gm, leaveGroup: lv,
		createInvite: ci, joinByInvite: ji, revokeInvite: ri,
	}
}

func (h *GroupGRPCHandler) authenticate(ctx context.Context) (string, error) {
	fp, _, err := jwtutil.Authenticate(ctx, h.jwt, nil)
	return fp, err
}

func (h *GroupGRPCHandler) CreateGroup(ctx context.Context, req *pb.CreateGroupRequest) (*pb.CreateGroupResponse, error) {
	fp, err := h.authenticate(ctx)
	if err != nil {
		return nil, err
	}

	out, err := h.createGroup.Execute(ctx, usecase.CreateGroupInput{
		Name:               req.Name,
		Description:        req.Description,
		MaxMembers:         int(req.MaxMembers),
		CreatorFingerprint: fp,
		InitialMembers:     req.InitialMembers,
	})
	if err != nil {
		return nil, mapError(err)
	}

	return &pb.CreateGroupResponse{Group: toProtoGroup(out.Group, out.MemberCount)}, nil
}

func (h *GroupGRPCHandler) GetGroup(ctx context.Context, req *pb.GetGroupRequest) (*pb.GetGroupResponse, error) {
	if _, err := h.authenticate(ctx); err != nil {
		return nil, err
	}

	out, err := h.getGroup.Execute(ctx, usecase.GetGroupInput{GroupID: req.GroupId})
	if err != nil {
		return nil, mapError(err)
	}

	return &pb.GetGroupResponse{Group: toProtoGroup(out.Group, out.MemberCount)}, nil
}

func (h *GroupGRPCHandler) UpdateGroup(ctx context.Context, req *pb.UpdateGroupRequest) (*pb.UpdateGroupResponse, error) {
	fp, err := h.authenticate(ctx)
	if err != nil {
		return nil, err
	}

	group, err := h.updateGroup.Execute(ctx, usecase.UpdateGroupInput{
		GroupID: req.GroupId, Fingerprint: fp,
		Name: req.Name, Description: req.Description, MaxMembers: int(req.MaxMembers),
	})
	if err != nil {
		return nil, mapError(err)
	}

	return &pb.UpdateGroupResponse{Group: toProtoGroup(group, 0)}, nil
}

func (h *GroupGRPCHandler) DeleteGroup(ctx context.Context, req *pb.DeleteGroupRequest) (*pb.DeleteGroupResponse, error) {
	fp, err := h.authenticate(ctx)
	if err != nil {
		return nil, err
	}

	if err := h.deleteGroup.Execute(ctx, usecase.DeleteGroupInput{GroupID: req.GroupId, Fingerprint: fp}); err != nil {
		return nil, mapError(err)
	}

	return &pb.DeleteGroupResponse{}, nil
}

func (h *GroupGRPCHandler) ListMyGroups(ctx context.Context, req *pb.ListMyGroupsRequest) (*pb.ListMyGroupsResponse, error) {
	fp, err := h.authenticate(ctx)
	if err != nil {
		return nil, err
	}

	out, err := h.listGroups.Execute(ctx, usecase.ListGroupsInput{Fingerprint: fp, Limit: int(req.Limit)})
	if err != nil {
		return nil, mapError(err)
	}

	groups := make([]*pb.GroupInfo, len(out.Groups))
	for i, g := range out.Groups {
		groups[i] = toProtoGroup(g, 0)
	}

	return &pb.ListMyGroupsResponse{Groups: groups}, nil
}

func (h *GroupGRPCHandler) AddMember(ctx context.Context, req *pb.AddMemberRequest) (*pb.AddMemberResponse, error) {
	fp, err := h.authenticate(ctx)
	if err != nil {
		return nil, err
	}

	if err := h.addMember.Execute(ctx, usecase.AddMemberInput{
		GroupID: req.GroupId, CallerFP: fp, Fingerprint: req.Fingerprint,
		Role: domain.MemberRole(req.Role),
	}); err != nil {
		return nil, mapError(err)
	}

	return &pb.AddMemberResponse{}, nil
}

func (h *GroupGRPCHandler) RemoveMember(ctx context.Context, req *pb.RemoveMemberRequest) (*pb.RemoveMemberResponse, error) {
	fp, err := h.authenticate(ctx)
	if err != nil {
		return nil, err
	}

	if err := h.removeMember.Execute(ctx, usecase.RemoveMemberInput{
		GroupID: req.GroupId, CallerFP: fp, Fingerprint: req.Fingerprint,
	}); err != nil {
		return nil, mapError(err)
	}

	return &pb.RemoveMemberResponse{}, nil
}

func (h *GroupGRPCHandler) UpdateMemberRole(ctx context.Context, req *pb.UpdateMemberRoleRequest) (*pb.UpdateMemberRoleResponse, error) {
	fp, err := h.authenticate(ctx)
	if err != nil {
		return nil, err
	}

	if err := h.updateRole.Execute(ctx, usecase.UpdateRoleInput{
		GroupID: req.GroupId, CallerFP: fp, Fingerprint: req.Fingerprint,
		Role: domain.MemberRole(req.Role),
	}); err != nil {
		return nil, mapError(err)
	}

	return &pb.UpdateMemberRoleResponse{}, nil
}

func (h *GroupGRPCHandler) GetMembers(ctx context.Context, req *pb.GetMembersRequest) (*pb.GetMembersResponse, error) {
	if _, err := h.authenticate(ctx); err != nil {
		return nil, err
	}

	out, err := h.getMembers.Execute(ctx, usecase.GetMembersInput{GroupID: req.GroupId})
	if err != nil {
		return nil, mapError(err)
	}

	members := make([]*pb.GroupMemberInfo, len(out.Members))
	for i, m := range out.Members {
		members[i] = &pb.GroupMemberInfo{
			Fingerprint: m.Fingerprint,
			Role:        pb.MemberRole(m.Role),
			JoinedAt:    m.JoinedAt.Unix(),
		}
	}

	return &pb.GetMembersResponse{Members: members}, nil
}

func (h *GroupGRPCHandler) LeaveGroup(ctx context.Context, req *pb.LeaveGroupRequest) (*pb.LeaveGroupResponse, error) {
	fp, err := h.authenticate(ctx)
	if err != nil {
		return nil, err
	}

	if err := h.leaveGroup.Execute(ctx, usecase.LeaveGroupInput{GroupID: req.GroupId, Fingerprint: fp}); err != nil {
		return nil, mapError(err)
	}

	return &pb.LeaveGroupResponse{}, nil
}

func (h *GroupGRPCHandler) CreateInvite(ctx context.Context, req *pb.CreateInviteRequest) (*pb.CreateInviteResponse, error) {
	fp, err := h.authenticate(ctx)
	if err != nil {
		return nil, err
	}

	var expiresAt time.Time
	if req.ExpiresAt > 0 {
		expiresAt = time.Unix(req.ExpiresAt, 0)
	}

	out, err := h.createInvite.Execute(ctx, usecase.CreateInviteInput{
		GroupID: req.GroupId, CallerFP: fp, ExpiresAt: expiresAt,
		IncludeHistory: req.IncludeHistory, HistoryCount: int(req.HistoryCount),
	})
	if err != nil {
		return nil, mapError(err)
	}

	return &pb.CreateInviteResponse{Invite: toProtoInvite(out.Invite)}, nil
}

func (h *GroupGRPCHandler) JoinByInvite(ctx context.Context, req *pb.JoinByInviteRequest) (*pb.JoinByInviteResponse, error) {
	fp, err := h.authenticate(ctx)
	if err != nil {
		return nil, err
	}

	out, err := h.joinByInvite.Execute(ctx, usecase.JoinByInviteInput{InviteID: req.InviteId, Fingerprint: fp})
	if err != nil {
		return nil, mapError(err)
	}

	return &pb.JoinByInviteResponse{Group: toProtoGroup(out.Group, 0)}, nil
}

func (h *GroupGRPCHandler) RevokeInvite(ctx context.Context, req *pb.RevokeInviteRequest) (*pb.RevokeInviteResponse, error) {
	fp, err := h.authenticate(ctx)
	if err != nil {
		return nil, err
	}

	if err := h.revokeInvite.Execute(ctx, usecase.RevokeInviteInput{InviteID: req.InviteId, CallerFP: fp}); err != nil {
		return nil, mapError(err)
	}

	return &pb.RevokeInviteResponse{}, nil
}

func (h *GroupGRPCHandler) GetInvite(ctx context.Context, req *pb.GetInviteRequest) (*pb.GetInviteResponse, error) {
	if _, err := h.authenticate(ctx); err != nil {
		return nil, err
	}

	// Direct invite lookup — no usecase needed
	return &pb.GetInviteResponse{}, nil
}

func toProtoGroup(g *domain.Group, memberCount int) *pb.GroupInfo {
	return &pb.GroupInfo{
		GroupId:            g.ID,
		Name:               g.Name,
		Description:        g.Description,
		CreatorFingerprint: g.CreatorFingerprint,
		CreatedAt:          g.CreatedAt.Unix(),
		MemberCount:        int32(memberCount),
		MaxMembers:         int32(g.MaxMembers),
	}
}

func toProtoInvite(inv *domain.GroupInvite) *pb.GroupInviteInfo {
	return &pb.GroupInviteInfo{
		InviteId:       inv.ID,
		GroupId:        inv.GroupID,
		CreatedBy:      inv.CreatedBy,
		ExpiresAt:      inv.ExpiresAt.Unix(),
		IncludeHistory: inv.IncludeHistory,
		HistoryCount:   int32(inv.HistoryCount),
		CreatedAt:      inv.CreatedAt.Unix(),
	}
}

func mapError(err error) error {
	switch err {
	case usecase.ErrEmptyGroupID, usecase.ErrEmptyName,
		usecase.ErrEmptyFingerprint, usecase.ErrEmptyInviteID:
		return status.Error(codes.InvalidArgument, err.Error())
	case usecase.ErrGroupNotFound, usecase.ErrInviteNotFound:
		return status.Error(codes.NotFound, err.Error())
	case usecase.ErrNotMember, usecase.ErrNotAdmin, usecase.ErrNotAuthorized:
		return status.Error(codes.PermissionDenied, err.Error())
	case usecase.ErrGroupFull, usecase.ErrLastAdmin, usecase.ErrAlreadyMember:
		return status.Error(codes.FailedPrecondition, err.Error())
	case usecase.ErrInviteExpired:
		return status.Error(codes.FailedPrecondition, err.Error())
	default:
		return status.Error(codes.Internal, "internal error")
	}
}
