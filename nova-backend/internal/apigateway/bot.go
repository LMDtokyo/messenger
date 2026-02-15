package apigateway

import (
	"encoding/json"
	"fmt"
	"net/http"

	pb "github.com/novamsg/backend/api/proto/bot"
)

func (g *Gateway) handleBotRegister(w http.ResponseWriter, r *http.Request) {
	var req struct {
		DisplayName string `json:"displayName"`
		Description string `json:"description"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	resp, err := g.bot.RegisterBot(grpcCtx(r), &pb.RegisterBotRequest{
		DisplayName: req.DisplayName,
		Description: req.Description,
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"bot":      botInfoJSON(resp.Bot),
		"botToken": resp.BotToken,
	})
}

func (g *Gateway) handleBotGet(w http.ResponseWriter, r *http.Request) {
	botID := r.PathValue("botId")
	if botID == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "bot_id is required"})
		return
	}

	resp, err := g.bot.GetBot(grpcCtx(r), &pb.GetBotRequest{BotId: botID})
	if err != nil {
		writeErr(w, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{"bot": botInfoJSON(resp.Bot)})
}

func (g *Gateway) handleBotList(w http.ResponseWriter, r *http.Request) {
	var offset, limit int32
	if v := r.URL.Query().Get("offset"); v != "" {
		fmt.Sscanf(v, "%d", &offset)
	}
	if v := r.URL.Query().Get("limit"); v != "" {
		fmt.Sscanf(v, "%d", &limit)
	}

	resp, err := g.bot.ListBots(grpcCtx(r), &pb.ListBotsRequest{
		Offset: offset,
		Limit:  limit,
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	bots := make([]map[string]any, len(resp.Bots))
	for i, b := range resp.Bots {
		bots[i] = botInfoJSON(b)
	}
	writeJSON(w, http.StatusOK, map[string]any{"bots": bots, "total": resp.Total})
}

func (g *Gateway) handleBotRevoke(w http.ResponseWriter, r *http.Request) {
	var req struct {
		BotID string `json:"botId"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	_, err := g.bot.RevokeBot(grpcCtx(r), &pb.RevokeBotRequest{BotId: req.BotID})
	if err != nil {
		writeErr(w, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"status": "revoked"})
}

func (g *Gateway) handleBotSend(w http.ResponseWriter, r *http.Request) {
	var req struct {
		BotToken             string `json:"botToken"`
		RecipientFingerprint string `json:"recipientFingerprint"`
		Content              string `json:"content"`
		ContentType          uint32 `json:"contentType"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	resp, err := g.bot.SendBotMessage(grpcCtx(r), &pb.SendBotMessageRequest{
		BotToken:             req.BotToken,
		RecipientFingerprint: req.RecipientFingerprint,
		Content:              req.Content,
		ContentType:          req.ContentType,
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"messageId": resp.MessageId,
		"timestamp": resp.Timestamp,
	})
}

func (g *Gateway) handleBotStartConv(w http.ResponseWriter, r *http.Request) {
	var req struct {
		BotID string `json:"botId"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	_, err := g.bot.StartConversation(grpcCtx(r), &pb.StartConversationRequest{BotId: req.BotID})
	if err != nil {
		writeErr(w, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"status": "started"})
}

func (g *Gateway) handleBotGetUpdates(w http.ResponseWriter, r *http.Request) {
	token := r.URL.Query().Get("token")
	if token == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "token is required"})
		return
	}

	var offset int64
	var limit, timeout int32
	if v := r.URL.Query().Get("offset"); v != "" {
		fmt.Sscanf(v, "%d", &offset)
	}
	if v := r.URL.Query().Get("limit"); v != "" {
		fmt.Sscanf(v, "%d", &limit)
	}
	if v := r.URL.Query().Get("timeout"); v != "" {
		fmt.Sscanf(v, "%d", &timeout)
	}

	resp, err := g.bot.GetUpdates(grpcCtx(r), &pb.GetUpdatesRequest{
		BotToken: token,
		Offset:   offset,
		Limit:    limit,
		Timeout:  timeout,
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	updates := make([]map[string]any, len(resp.Updates))
	for i, u := range resp.Updates {
		updates[i] = map[string]any{
			"updateId":          u.UpdateId,
			"senderFingerprint": u.SenderFingerprint,
			"content":           u.Content,
			"timestamp":         u.Timestamp,
			"type":              u.Type.String(),
			"callbackData":      u.CallbackData,
			"messageId":         u.MessageId,
		}
	}
	writeJSON(w, http.StatusOK, map[string]any{"updates": updates})
}

func (g *Gateway) handleBotSetWebhook(w http.ResponseWriter, r *http.Request) {
	var req struct {
		BotToken string `json:"botToken"`
		URL      string `json:"url"`
		Secret   string `json:"secret"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	resp, err := g.bot.SetWebhook(grpcCtx(r), &pb.SetWebhookRequest{
		BotToken: req.BotToken,
		Url:      req.URL,
		Secret:   req.Secret,
	})
	if err != nil {
		writeErr(w, err)
		return
	}
	result := map[string]string{"status": "ok"}
	if resp.Secret != "" {
		result["secret"] = resp.Secret
	}
	writeJSON(w, http.StatusOK, result)
}

func (g *Gateway) handleBotUserMessage(w http.ResponseWriter, r *http.Request) {
	var req struct {
		BotID   string `json:"botId"`
		Content string `json:"content"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	resp, err := g.bot.SendUserToBot(grpcCtx(r), &pb.SendUserToBotRequest{
		BotId:   req.BotID,
		Content: req.Content,
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	result := map[string]any{
		"messageId": resp.MessageId,
		"timestamp": resp.Timestamp,
	}
	if resp.BotReply != nil {
		buttons := make([]map[string]string, len(resp.BotReply.InlineButtons))
		for i, b := range resp.BotReply.InlineButtons {
			buttons[i] = map[string]string{"text": b.Text, "callbackData": b.CallbackData}
		}
		result["botReply"] = map[string]any{
			"content":       resp.BotReply.Content,
			"inlineButtons": buttons,
		}
	}
	writeJSON(w, http.StatusOK, result)
}

func (g *Gateway) handleBotCallback(w http.ResponseWriter, r *http.Request) {
	var req struct {
		BotID        string `json:"botId"`
		MessageID    string `json:"messageId"`
		CallbackData string `json:"callbackData"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	resp, err := g.bot.SendCallback(grpcCtx(r), &pb.SendCallbackRequest{
		BotId:        req.BotID,
		MessageId:    req.MessageID,
		CallbackData: req.CallbackData,
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"callbackId": resp.CallbackId,
		"timestamp":  resp.Timestamp,
	})
}

func (g *Gateway) handleBotSendMedia(w http.ResponseWriter, r *http.Request) {
	var req struct {
		BotToken             string `json:"botToken"`
		RecipientFingerprint string `json:"recipientFingerprint"`
		SizeBytes            int64  `json:"sizeBytes"`
		ContentType          string `json:"contentType"`
		Caption              string `json:"caption"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	resp, err := g.bot.SendMedia(grpcCtx(r), &pb.SendMediaRequest{
		BotToken:             req.BotToken,
		RecipientFingerprint: req.RecipientFingerprint,
		SizeBytes:            req.SizeBytes,
		ContentType:          req.ContentType,
		Caption:              req.Caption,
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

func (g *Gateway) handleBotConfirmMedia(w http.ResponseWriter, r *http.Request) {
	var req struct {
		BotToken string `json:"botToken"`
		MediaID  string `json:"mediaId"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	resp, err := g.bot.ConfirmMedia(grpcCtx(r), &pb.ConfirmMediaRequest{
		BotToken: req.BotToken,
		MediaId:  req.MediaID,
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"messageId":   resp.MessageId,
		"timestamp":   resp.Timestamp,
		"downloadUrl": resp.DownloadUrl,
	})
}

func (g *Gateway) handleBotSetCommands(w http.ResponseWriter, r *http.Request) {
	var req struct {
		BotToken string `json:"botToken"`
		Commands []struct {
			Command     string `json:"command"`
			Description string `json:"description"`
		} `json:"commands"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	cmds := make([]*pb.BotCommand, len(req.Commands))
	for i, c := range req.Commands {
		cmds[i] = &pb.BotCommand{Command: c.Command, Description: c.Description}
	}

	_, err := g.bot.SetMyCommands(grpcCtx(r), &pb.SetMyCommandsRequest{
		BotToken: req.BotToken,
		Commands: cmds,
	})
	if err != nil {
		writeErr(w, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (g *Gateway) handleBotGetCommands(w http.ResponseWriter, r *http.Request) {
	botID := r.PathValue("botId")
	if botID == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "bot_id is required"})
		return
	}

	resp, err := g.bot.GetMyCommands(grpcCtx(r), &pb.GetMyCommandsRequest{BotId: botID})
	if err != nil {
		writeErr(w, err)
		return
	}

	cmds := make([]map[string]string, len(resp.Commands))
	for i, c := range resp.Commands {
		cmds[i] = map[string]string{"command": c.Command, "description": c.Description}
	}
	writeJSON(w, http.StatusOK, map[string]any{"commands": cmds})
}

func botInfoJSON(b *pb.BotInfo) map[string]any {
	if b == nil {
		return nil
	}
	return map[string]any{
		"botId":       b.BotId,
		"ownerId":     b.OwnerId,
		"displayName": b.DisplayName,
		"description": b.Description,
		"avatarUrl":   b.AvatarUrl,
		"createdAt":   b.CreatedAt,
		"active":      b.Active,
	}
}
