package apigateway

import (
	"encoding/json"
	"net/http"
	"strconv"

	grouppb "github.com/novamsg/backend/api/proto/group"
)

func (g *Gateway) handleGroupCreate(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Name           string   `json:"name"`
		Description    string   `json:"description"`
		MaxMembers     int32    `json:"maxMembers"`
		InitialMembers []string `json:"initialMembers"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	resp, err := g.group.CreateGroup(grpcCtx(r), &grouppb.CreateGroupRequest{
		Name:           req.Name,
		Description:    req.Description,
		MaxMembers:     req.MaxMembers,
		InitialMembers: req.InitialMembers,
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	writeJSON(w, http.StatusOK, groupInfoToJSON(resp.Group))
}

func (g *Gateway) handleGroupGet(w http.ResponseWriter, r *http.Request) {
	groupID := r.PathValue("groupId")

	resp, err := g.group.GetGroup(grpcCtx(r), &grouppb.GetGroupRequest{GroupId: groupID})
	if err != nil {
		writeErr(w, err)
		return
	}

	writeJSON(w, http.StatusOK, groupInfoToJSON(resp.Group))
}

func (g *Gateway) handleGroupUpdate(w http.ResponseWriter, r *http.Request) {
	groupID := r.PathValue("groupId")

	var req struct {
		Name        string `json:"name"`
		Description string `json:"description"`
		MaxMembers  int32  `json:"maxMembers"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	resp, err := g.group.UpdateGroup(grpcCtx(r), &grouppb.UpdateGroupRequest{
		GroupId: groupID, Name: req.Name, Description: req.Description, MaxMembers: req.MaxMembers,
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	writeJSON(w, http.StatusOK, groupInfoToJSON(resp.Group))
}

func (g *Gateway) handleGroupDelete(w http.ResponseWriter, r *http.Request) {
	groupID := r.PathValue("groupId")

	_, err := g.group.DeleteGroup(grpcCtx(r), &grouppb.DeleteGroupRequest{GroupId: groupID})
	if err != nil {
		writeErr(w, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (g *Gateway) handleGroupList(w http.ResponseWriter, r *http.Request) {
	limit := int32(50)
	if v, err := strconv.ParseInt(r.URL.Query().Get("limit"), 10, 32); err == nil {
		limit = int32(v)
	}

	resp, err := g.group.ListMyGroups(grpcCtx(r), &grouppb.ListMyGroupsRequest{Limit: limit})
	if err != nil {
		writeErr(w, err)
		return
	}

	groups := make([]map[string]any, 0, len(resp.Groups))
	for _, g := range resp.Groups {
		groups = append(groups, groupInfoToJSON(g))
	}

	writeJSON(w, http.StatusOK, map[string]any{"groups": groups})
}

func (g *Gateway) handleGroupAddMember(w http.ResponseWriter, r *http.Request) {
	groupID := r.PathValue("groupId")

	var req struct {
		Fingerprint string `json:"fingerprint"`
		Role        int32  `json:"role"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	_, err := g.group.AddMember(grpcCtx(r), &grouppb.AddMemberRequest{
		GroupId: groupID, Fingerprint: req.Fingerprint, Role: grouppb.MemberRole(req.Role),
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (g *Gateway) handleGroupRemoveMember(w http.ResponseWriter, r *http.Request) {
	groupID := r.PathValue("groupId")

	var req struct {
		Fingerprint string `json:"fingerprint"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	_, err := g.group.RemoveMember(grpcCtx(r), &grouppb.RemoveMemberRequest{
		GroupId: groupID, Fingerprint: req.Fingerprint,
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (g *Gateway) handleGroupUpdateRole(w http.ResponseWriter, r *http.Request) {
	groupID := r.PathValue("groupId")

	var req struct {
		Fingerprint string `json:"fingerprint"`
		Role        int32  `json:"role"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	_, err := g.group.UpdateMemberRole(grpcCtx(r), &grouppb.UpdateMemberRoleRequest{
		GroupId: groupID, Fingerprint: req.Fingerprint, Role: grouppb.MemberRole(req.Role),
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (g *Gateway) handleGroupGetMembers(w http.ResponseWriter, r *http.Request) {
	groupID := r.PathValue("groupId")

	resp, err := g.group.GetMembers(grpcCtx(r), &grouppb.GetMembersRequest{GroupId: groupID})
	if err != nil {
		writeErr(w, err)
		return
	}

	members := make([]map[string]any, 0, len(resp.Members))
	for _, m := range resp.Members {
		members = append(members, map[string]any{
			"fingerprint": m.Fingerprint,
			"role":        int(m.Role),
			"joinedAt":    m.JoinedAt,
		})
	}

	writeJSON(w, http.StatusOK, map[string]any{"members": members})
}

func (g *Gateway) handleGroupLeave(w http.ResponseWriter, r *http.Request) {
	groupID := r.PathValue("groupId")

	_, err := g.group.LeaveGroup(grpcCtx(r), &grouppb.LeaveGroupRequest{GroupId: groupID})
	if err != nil {
		writeErr(w, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (g *Gateway) handleGroupCreateInvite(w http.ResponseWriter, r *http.Request) {
	groupID := r.PathValue("groupId")

	var req struct {
		ExpiresAt      int64 `json:"expiresAt"`
		IncludeHistory bool  `json:"includeHistory"`
		HistoryCount   int32 `json:"historyCount"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	resp, err := g.group.CreateInvite(grpcCtx(r), &grouppb.CreateInviteRequest{
		GroupId: groupID, ExpiresAt: req.ExpiresAt,
		IncludeHistory: req.IncludeHistory, HistoryCount: req.HistoryCount,
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"inviteId":       resp.Invite.InviteId,
		"groupId":        resp.Invite.GroupId,
		"expiresAt":      resp.Invite.ExpiresAt,
		"includeHistory": resp.Invite.IncludeHistory,
		"historyCount":   resp.Invite.HistoryCount,
	})
}

func (g *Gateway) handleGroupJoinByInvite(w http.ResponseWriter, r *http.Request) {
	inviteID := r.PathValue("inviteId")

	resp, err := g.group.JoinByInvite(grpcCtx(r), &grouppb.JoinByInviteRequest{InviteId: inviteID})
	if err != nil {
		writeErr(w, err)
		return
	}

	writeJSON(w, http.StatusOK, groupInfoToJSON(resp.Group))
}

func (g *Gateway) handleGroupRevokeInvite(w http.ResponseWriter, r *http.Request) {
	inviteID := r.PathValue("inviteId")

	_, err := g.group.RevokeInvite(grpcCtx(r), &grouppb.RevokeInviteRequest{InviteId: inviteID})
	if err != nil {
		writeErr(w, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (g *Gateway) handleGroupGetInvite(w http.ResponseWriter, r *http.Request) {
	inviteID := r.PathValue("inviteId")

	resp, err := g.group.GetInvite(grpcCtx(r), &grouppb.GetInviteRequest{InviteId: inviteID})
	if err != nil {
		writeErr(w, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"inviteId":       resp.Invite.InviteId,
		"groupId":        resp.Invite.GroupId,
		"expiresAt":      resp.Invite.ExpiresAt,
		"includeHistory": resp.Invite.IncludeHistory,
		"historyCount":   resp.Invite.HistoryCount,
		"createdAt":      resp.Invite.CreatedAt,
	})
}

func groupInfoToJSON(g *grouppb.GroupInfo) map[string]any {
	return map[string]any{
		"groupId":            g.GroupId,
		"name":               g.Name,
		"description":        g.Description,
		"creatorFingerprint": g.CreatorFingerprint,
		"createdAt":          g.CreatedAt,
		"memberCount":        g.MemberCount,
		"maxMembers":         g.MaxMembers,
	}
}
