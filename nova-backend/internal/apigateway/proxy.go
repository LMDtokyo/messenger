package apigateway

import (
	"encoding/base64"
	"encoding/json"
	"net/http"
	"strconv"

	chatpb "github.com/novamsg/backend/api/proto/chat"
	mediapb "github.com/novamsg/backend/api/proto/media"
	presencepb "github.com/novamsg/backend/api/proto/presence"
	"google.golang.org/grpc/metadata"
)

func (g *Gateway) handleChatSend(w http.ResponseWriter, r *http.Request) {
	var req struct {
		ChatID               string `json:"chatId"`
		RecipientFingerprint string `json:"recipientFingerprint"`
		SealedSenderEnvelope string `json:"sealedSenderEnvelope"`
		ContentType          uint32 `json:"contentType"`
		TTLSeconds           int32  `json:"ttlSeconds"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	envelope, _ := base64.StdEncoding.DecodeString(req.SealedSenderEnvelope)

	resp, err := g.chat.SendMessage(grpcCtx(r), &chatpb.SendMessageRequest{
		Message: &chatpb.SealedMessage{
			ChatId:               req.ChatID,
			RecipientFingerprint: req.RecipientFingerprint,
			SealedSenderEnvelope: envelope,
			ContentType:          req.ContentType,
			TtlSeconds:           req.TTLSeconds,
		},
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"chatId":    resp.Meta.ChatId,
		"messageId": resp.Meta.MessageId,
		"timestamp": resp.Meta.Timestamp,
	})
}

func (g *Gateway) handleChatAck(w http.ResponseWriter, r *http.Request) {
	var req struct {
		ChatID            string `json:"chatId"`
		MessageID         string `json:"messageId"`
		SenderFingerprint string `json:"senderFingerprint"`
		Status            uint32 `json:"status"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	pairs := []string{}
	if auth := r.Header.Get("Authorization"); auth != "" {
		pairs = append(pairs, "authorization", auth)
	}
	if req.SenderFingerprint != "" {
		pairs = append(pairs, "x-sender-fingerprint", req.SenderFingerprint)
	}
	ctx := metadata.NewOutgoingContext(r.Context(), metadata.Pairs(pairs...))

	_, err := g.chat.AckMessage(ctx, &chatpb.AckMessageRequest{
		Receipt: &chatpb.DeliveryReceipt{
			ChatId:    req.ChatID,
			MessageId: req.MessageID,
			Status:    req.Status,
		},
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (g *Gateway) handleChatHistory(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	chatID := q.Get("chatId")

	limit := int32(50)
	if v, err := strconv.ParseInt(q.Get("limit"), 10, 32); err == nil {
		limit = int32(v)
	}
	var before int64
	if v, err := strconv.ParseInt(q.Get("before"), 10, 64); err == nil {
		before = v
	}

	resp, err := g.chat.GetHistory(grpcCtx(r), &chatpb.GetHistoryRequest{
		ChatId:          chatID,
		BeforeTimestamp: before,
		Limit:           limit,
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	messages := make([]map[string]any, 0, len(resp.Messages))
	for _, m := range resp.Messages {
		messages = append(messages, map[string]any{
			"chatId":                m.ChatId,
			"messageId":            m.MessageId,
			"timestamp":            m.Timestamp,
			"recipientFingerprint": m.RecipientFingerprint,
			"sealedSenderEnvelope": base64.StdEncoding.EncodeToString(m.SealedSenderEnvelope),
			"contentType":          m.ContentType,
		})
	}

	writeJSON(w, http.StatusOK, map[string]any{"messages": messages})
}

func (g *Gateway) handleGetChats(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	limit := int32(100)
	if v, err := strconv.ParseInt(q.Get("limit"), 10, 32); err == nil {
		limit = int32(v)
	}

	resp, err := g.chat.GetUserChats(grpcCtx(r), &chatpb.GetUserChatsRequest{
		Limit: limit,
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	chats := make([]map[string]any, 0, len(resp.Chats))
	for _, c := range resp.Chats {
		chats = append(chats, map[string]any{
			"chatId":        c.ChatId,
			"lastMessageAt": c.LastMessageAt,
			"unreadCount":   c.UnreadCount,
		})
	}

	writeJSON(w, http.StatusOK, map[string]any{"chats": chats})
}

func (g *Gateway) handleGetPresence(w http.ResponseWriter, r *http.Request) {
	userID := r.PathValue("userId")

	resp, err := g.presence.GetStatus(grpcCtx(r), &presencepb.GetStatusRequest{
		UserId: userID,
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"userId":   resp.Presence.UserId,
		"online":   resp.Presence.Online,
		"lastSeen": resp.Presence.LastSeen,
	})
}

func (g *Gateway) handleBulkPresence(w http.ResponseWriter, r *http.Request) {
	var req struct {
		UserIDs []string `json:"userIds"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	resp, err := g.presence.GetBulkStatus(grpcCtx(r), &presencepb.GetBulkStatusRequest{
		UserIds: req.UserIDs,
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	presences := make([]map[string]any, 0, len(resp.Presences))
	for _, p := range resp.Presences {
		presences = append(presences, map[string]any{
			"userId":   p.UserId,
			"online":   p.Online,
			"lastSeen": p.LastSeen,
		})
	}

	writeJSON(w, http.StatusOK, map[string]any{"presences": presences})
}

func (g *Gateway) handleMediaUpload(w http.ResponseWriter, r *http.Request) {
	var req struct {
		OwnerFingerprint string `json:"ownerFingerprint"`
		SizeBytes        int64  `json:"sizeBytes"`
		ContentType      string `json:"contentType"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	resp, err := g.media.RequestUpload(grpcCtx(r), &mediapb.RequestUploadReq{
		OwnerFingerprint: req.OwnerFingerprint,
		SizeBytes:        req.SizeBytes,
		ContentType:      req.ContentType,
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"mediaId":   resp.MediaId,
		"uploadUrl": resp.UploadUrl,
	})
}

func (g *Gateway) handleMediaConfirm(w http.ResponseWriter, r *http.Request) {
	var req struct {
		MediaID          string `json:"mediaId"`
		OwnerFingerprint string `json:"ownerFingerprint"`
		EncryptedHash    string `json:"encryptedHash"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	hash, _ := base64.StdEncoding.DecodeString(req.EncryptedHash)

	resp, err := g.media.ConfirmUpload(grpcCtx(r), &mediapb.ConfirmUploadReq{
		MediaId:          req.MediaID,
		OwnerFingerprint: req.OwnerFingerprint,
		EncryptedHash:    hash,
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"file": map[string]any{
			"mediaId": resp.File.MediaId,
			"status":  resp.File.Status,
		},
	})
}

func (g *Gateway) handleMediaDownload(w http.ResponseWriter, r *http.Request) {
	mediaID := r.PathValue("mediaId")

	resp, err := g.media.RequestDownload(grpcCtx(r), &mediapb.RequestDownloadReq{
		MediaId: mediaID,
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{"downloadUrl": resp.DownloadUrl})
}

func (g *Gateway) handleAvatarUpload(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Fingerprint string `json:"fingerprint"`
		ContentType string `json:"contentType"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	resp, err := g.media.RequestAvatarUpload(grpcCtx(r), &mediapb.RequestAvatarUploadReq{
		Fingerprint: req.Fingerprint,
		ContentType: req.ContentType,
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"uploadUrl": resp.UploadUrl,
	})
}
