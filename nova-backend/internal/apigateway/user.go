package apigateway

import (
	"encoding/base64"
	"encoding/json"
	"net/http"
	"strconv"

	chatpb "github.com/novamsg/backend/api/proto/chat"
	userpb "github.com/novamsg/backend/api/proto/user"
)

func (g *Gateway) handleAddContact(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Fingerprint string `json:"fingerprint"`
		DisplayName string `json:"displayName"`
		PublicKey   string `json:"publicKey"`
		AvatarURL   string `json:"avatarUrl"`
		Verified    bool   `json:"verified"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	_, err := g.user.AddContact(grpcCtx(r), &userpb.AddContactRequest{
		Contact: &userpb.ContactEntry{
			Fingerprint: req.Fingerprint,
			DisplayName: req.DisplayName,
			PublicKey:   req.PublicKey,
			AvatarUrl:   req.AvatarURL,
			Verified:    req.Verified,
		},
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"status": "added"})
}

func (g *Gateway) handleRemoveContact(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Fingerprint string `json:"fingerprint"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	_, err := g.user.RemoveContact(grpcCtx(r), &userpb.RemoveContactRequest{
		Fingerprint: req.Fingerprint,
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"status": "removed"})
}

func (g *Gateway) handleGetContacts(w http.ResponseWriter, r *http.Request) {
	resp, err := g.user.GetContacts(grpcCtx(r), &userpb.GetContactsRequest{})
	if err != nil {
		writeErr(w, err)
		return
	}

	contacts := make([]map[string]any, 0, len(resp.Contacts))
	for _, c := range resp.Contacts {
		contacts = append(contacts, map[string]any{
			"fingerprint": c.Fingerprint,
			"displayName": c.DisplayName,
			"publicKey":   c.PublicKey,
			"avatarUrl":   c.AvatarUrl,
			"addedAt":     c.AddedAt,
			"verified":    c.Verified,
		})
	}

	writeJSON(w, http.StatusOK, map[string]any{"contacts": contacts})
}

func (g *Gateway) handleUpdateContact(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Fingerprint string `json:"fingerprint"`
		DisplayName string `json:"displayName"`
		PublicKey   string `json:"publicKey"`
		AvatarURL   string `json:"avatarUrl"`
		Verified    bool   `json:"verified"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	_, err := g.user.UpdateContact(grpcCtx(r), &userpb.UpdateContactRequest{
		Contact: &userpb.ContactEntry{
			Fingerprint: req.Fingerprint,
			DisplayName: req.DisplayName,
			PublicKey:   req.PublicKey,
			AvatarUrl:   req.AvatarURL,
			Verified:    req.Verified,
		},
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"status": "updated"})
}

func (g *Gateway) handleSyncContacts(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Contacts   []contactJSON `json:"contacts"`
		LastSyncAt int64         `json:"lastSyncAt"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	pbContacts := make([]*userpb.ContactEntry, len(req.Contacts))
	for i, c := range req.Contacts {
		pbContacts[i] = &userpb.ContactEntry{
			Fingerprint: c.Fingerprint,
			DisplayName: c.DisplayName,
			PublicKey:   c.PublicKey,
			AvatarUrl:   c.AvatarURL,
			Verified:    c.Verified,
		}
	}

	resp, err := g.user.SyncContacts(grpcCtx(r), &userpb.SyncContactsRequest{
		Contacts:   pbContacts,
		LastSyncAt: req.LastSyncAt,
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	contacts := make([]map[string]any, 0, len(resp.Contacts))
	for _, c := range resp.Contacts {
		contacts = append(contacts, map[string]any{
			"fingerprint": c.Fingerprint,
			"displayName": c.DisplayName,
			"publicKey":   c.PublicKey,
			"avatarUrl":   c.AvatarUrl,
			"addedAt":     c.AddedAt,
			"verified":    c.Verified,
		})
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"contacts":            contacts,
		"deletedFingerprints": resp.DeletedFingerprints,
		"serverTimestamp":     resp.ServerTimestamp,
	})
}

type contactJSON struct {
	Fingerprint string `json:"fingerprint"`
	DisplayName string `json:"displayName"`
	PublicKey   string `json:"publicKey"`
	AvatarURL   string `json:"avatarUrl"`
	Verified    bool   `json:"verified"`
}

func (g *Gateway) handleSaveSettings(w http.ResponseWriter, r *http.Request) {
	var req settingsJSON
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	_, err := g.user.SaveSettings(grpcCtx(r), &userpb.SaveSettingsRequest{
		Settings: &userpb.UserSettings{
			DisplayName:           req.DisplayName,
			PrivacyOverlayEnabled: req.PrivacyOverlayEnabled,
			Panic: &userpb.PanicConfig{
				Hotkey:        req.PanicHotkey,
				CleanMessages: req.PanicCleanMessages,
				CleanKeys:     req.PanicCleanKeys,
				CleanMedia:    req.PanicCleanMedia,
			},
			OhttpRelay:           req.OhttpRelay,
			CacheRetentionDays:   req.CacheRetentionDays,
			StatusEmoji:          req.StatusEmoji,
			StatusText:           req.StatusText,
			NotificationsEnabled: req.NotificationsEnabled,
			NotificationSound:    req.NotificationSound,
			NotifyDms:            req.NotifyDMs,
			NotifyGroups:         req.NotifyGroups,
			AnonymousPush:        req.AnonymousPush,
			HidePreview:          req.HidePreview,
			AutoCleanupEnabled:   req.AutoCleanupEnabled,
			AutoCleanupDays:      req.AutoCleanupDays,
			AutoDestructDays:     req.AutoDestructDays,
			ThemeId:              req.ThemeID,
			AccentColor:          req.AccentColor,
			BorderRadius:         req.BorderRadius,
			BubbleStyle:          req.BubbleStyle,
			ChatBgType:           req.ChatBgType,
			ChatBgValue:          req.ChatBgValue,
			FractalVariant:       req.FractalVariant,
		},
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"status": "saved"})
}

func (g *Gateway) handleLoadSettings(w http.ResponseWriter, r *http.Request) {
	resp, err := g.user.LoadSettings(grpcCtx(r), &userpb.LoadSettingsRequest{})
	if err != nil {
		writeErr(w, err)
		return
	}

	s := resp.Settings
	var panic_ *userpb.PanicConfig
	if s.Panic != nil {
		panic_ = s.Panic
	} else {
		panic_ = &userpb.PanicConfig{}
	}

	writeJSON(w, http.StatusOK, settingsJSON{
		DisplayName:           s.DisplayName,
		PrivacyOverlayEnabled: s.PrivacyOverlayEnabled,
		PanicHotkey:           panic_.Hotkey,
		PanicCleanMessages:    panic_.CleanMessages,
		PanicCleanKeys:        panic_.CleanKeys,
		PanicCleanMedia:       panic_.CleanMedia,
		OhttpRelay:            s.OhttpRelay,
		CacheRetentionDays:    s.CacheRetentionDays,
		StatusEmoji:           s.StatusEmoji,
		StatusText:            s.StatusText,
		NotificationsEnabled:  s.NotificationsEnabled,
		NotificationSound:     s.NotificationSound,
		NotifyDMs:             s.NotifyDms,
		NotifyGroups:          s.NotifyGroups,
		AnonymousPush:         s.AnonymousPush,
		HidePreview:           s.HidePreview,
		AutoCleanupEnabled:    s.AutoCleanupEnabled,
		AutoCleanupDays:       s.AutoCleanupDays,
		AutoDestructDays:      s.AutoDestructDays,
		ThemeID:               s.ThemeId,
		AccentColor:           s.AccentColor,
		BorderRadius:          s.BorderRadius,
		BubbleStyle:           s.BubbleStyle,
		ChatBgType:            s.ChatBgType,
		ChatBgValue:           s.ChatBgValue,
		FractalVariant:        s.FractalVariant,
	})
}

type settingsJSON struct {
	DisplayName           string `json:"displayName"`
	PrivacyOverlayEnabled bool   `json:"privacyOverlayEnabled"`
	PanicHotkey           string `json:"panicHotkey"`
	PanicCleanMessages    bool   `json:"panicCleanMessages"`
	PanicCleanKeys        bool   `json:"panicCleanKeys"`
	PanicCleanMedia       bool   `json:"panicCleanMedia"`
	OhttpRelay            string `json:"ohttpRelay"`
	CacheRetentionDays    int32  `json:"cacheRetentionDays"`
	StatusEmoji           string `json:"statusEmoji"`
	StatusText            string `json:"statusText"`
	NotificationsEnabled  bool   `json:"notificationsEnabled"`
	NotificationSound     bool   `json:"notificationSound"`
	NotifyDMs             bool   `json:"notifyDMs"`
	NotifyGroups          bool   `json:"notifyGroups"`
	AnonymousPush         bool   `json:"anonymousPush"`
	HidePreview           bool   `json:"hidePreview"`
	AutoCleanupEnabled    bool   `json:"autoCleanupEnabled"`
	AutoCleanupDays       int32  `json:"autoCleanupDays"`
	AutoDestructDays      int32  `json:"autoDestructDays"`
	ThemeID               string `json:"themeId"`
	AccentColor           string `json:"accentColor"`
	BorderRadius          int32  `json:"borderRadius"`
	BubbleStyle           string `json:"bubbleStyle"`
	ChatBgType            string `json:"chatBgType"`
	ChatBgValue           string `json:"chatBgValue"`
	FractalVariant        int32  `json:"fractalVariant"`
}

func (g *Gateway) handleChatSearch(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	chatID := q.Get("chatId")

	limit := int32(50)
	if v, err := strconv.ParseInt(q.Get("limit"), 10, 32); err == nil {
		limit = int32(v)
	}

	var from, to int64
	if v, err := strconv.ParseInt(q.Get("from"), 10, 64); err == nil {
		from = v
	}
	if v, err := strconv.ParseInt(q.Get("to"), 10, 64); err == nil {
		to = v
	}

	resp, err := g.chat.SearchMessages(grpcCtx(r), &chatpb.SearchMessagesRequest{
		ChatId:        chatID,
		FromTimestamp: from,
		ToTimestamp:   to,
		Limit:         limit,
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

func (g *Gateway) handleChatDelete(w http.ResponseWriter, r *http.Request) {
	var req struct {
		ChatID    string `json:"chatId"`
		MessageID string `json:"messageId"`
		Timestamp int64  `json:"timestamp"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid request body"})
		return
	}

	_, err := g.chat.DeleteMessage(grpcCtx(r), &chatpb.DeleteMessageRequest{
		ChatId:    req.ChatID,
		MessageId: req.MessageID,
		Timestamp: req.Timestamp,
	})
	if err != nil {
		writeErr(w, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"status": "deleted"})
}
