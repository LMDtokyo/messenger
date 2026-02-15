package apigateway

import (
	"context"
	"crypto/ed25519"
	"encoding/json"
	"net/http"
	"os"
	"strings"

	authpb "github.com/novamsg/backend/api/proto/auth"
	botpb "github.com/novamsg/backend/api/proto/bot"
	chatpb "github.com/novamsg/backend/api/proto/chat"
	grouppb "github.com/novamsg/backend/api/proto/group"
	keypb "github.com/novamsg/backend/api/proto/keys"
	backuppb "github.com/novamsg/backend/api/proto/backup"
	mediapb "github.com/novamsg/backend/api/proto/media"
	presencepb "github.com/novamsg/backend/api/proto/presence"
	userpb "github.com/novamsg/backend/api/proto/user"
	"go.uber.org/zap"
	"google.golang.org/grpc"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/metadata"
	"google.golang.org/grpc/status"
)

type Gateway struct {
	auth           authpb.AuthServiceClient
	bot            botpb.BotServiceClient
	chat           chatpb.ChatServiceClient
	keys           keypb.KeyServiceClient
	media          mediapb.MediaServiceClient
	presence       presencepb.PresenceServiceClient
	user           userpb.UserServiceClient
	backup         backuppb.BackupServiceClient
	group          grouppb.GroupServiceClient
	log            *zap.Logger
	limiter        *RateLimiter
	allowedOrigins map[string]bool
	jwtPubKey      ed25519.PublicKey
}

func New(authConn, chatConn, presenceConn, mediaConn, keyConn, userConn, botConn, backupConn, groupConn *grpc.ClientConn, log *zap.Logger) *Gateway {
	origins := make(map[string]bool)
	raw := os.Getenv("CORS_ORIGINS")
	if raw == "" {
		raw = "http://localhost:3000"
	}
	for _, o := range strings.Split(raw, ",") {
		o = strings.TrimSpace(o)
		if o != "" {
			origins[o] = true
		}
	}

	var pubKey ed25519.PublicKey
	if key, err := loadJWTPublicKey(); err == nil {
		pubKey = key
		log.Info("jwt auth middleware enabled")
	} else {
		log.Warn("jwt key not loaded, auth middleware disabled", zap.Error(err))
	}

	return &Gateway{
		auth:           authpb.NewAuthServiceClient(authConn),
		bot:            botpb.NewBotServiceClient(botConn),
		chat:           chatpb.NewChatServiceClient(chatConn),
		keys:           keypb.NewKeyServiceClient(keyConn),
		media:          mediapb.NewMediaServiceClient(mediaConn),
		presence:       presencepb.NewPresenceServiceClient(presenceConn),
		user:           userpb.NewUserServiceClient(userConn),
		backup:         backuppb.NewBackupServiceClient(backupConn),
		group:          grouppb.NewGroupServiceClient(groupConn),
		log:            log,
		limiter:        NewRateLimiter(),
		allowedOrigins: origins,
		jwtPubKey:      pubKey,
	}
}

func (g *Gateway) Stop() {
	g.limiter.Stop()
}

func (g *Gateway) Handler() http.Handler {
	mux := http.NewServeMux()

	// Public auth endpoints — no JWT required
	mux.HandleFunc("POST /v1/auth/register", g.handleRegister)
	mux.HandleFunc("POST /v1/auth/challenge", g.handleChallenge)
	mux.HandleFunc("POST /v1/auth/verify", g.handleVerify)
	mux.HandleFunc("POST /v1/auth/refresh", g.handleRefresh)

	// Session cookie management
	mux.HandleFunc("DELETE /v1/auth/session-cookie", g.handleClearSessionCookie)

	// Protected auth endpoints
	mux.HandleFunc("GET /v1/auth/sessions", g.requireAuth(g.handleListSessions))
	mux.HandleFunc("DELETE /v1/auth/sessions", g.requireAuth(g.handleRevokeSession))
	mux.HandleFunc("POST /v1/auth/delete", g.handleDeleteAccount)

	// Chat — all protected
	mux.HandleFunc("POST /v1/chat/send", g.requireAuth(g.handleChatSend))
	mux.HandleFunc("GET /v1/chat/history", g.requireAuth(g.handleChatHistory))
	mux.HandleFunc("POST /v1/chat/ack", g.requireAuth(g.handleChatAck))
	mux.HandleFunc("GET /v1/chat/search", g.requireAuth(g.handleChatSearch))
	mux.HandleFunc("DELETE /v1/chat/message", g.requireAuth(g.handleChatDelete))
	mux.HandleFunc("GET /v1/chat/chats", g.requireAuth(g.handleGetChats))

	// Keys — protected
	mux.HandleFunc("POST /v1/keys/bundle", g.requireAuth(g.handleKeyUpload))
	mux.HandleFunc("GET /v1/keys/bundle/{userId}", g.requireAuth(g.handleKeyGet))

	// Presence — protected
	mux.HandleFunc("GET /v1/presence/{userId}", g.requireAuth(g.handleGetPresence))
	mux.HandleFunc("POST /v1/presence/bulk", g.requireAuth(g.handleBulkPresence))

	// User — all protected
	mux.HandleFunc("POST /v1/user/contacts", g.requireAuth(g.handleAddContact))
	mux.HandleFunc("DELETE /v1/user/contacts", g.requireAuth(g.handleRemoveContact))
	mux.HandleFunc("GET /v1/user/contacts", g.requireAuth(g.handleGetContacts))
	mux.HandleFunc("PUT /v1/user/contacts", g.requireAuth(g.handleUpdateContact))
	mux.HandleFunc("POST /v1/user/contacts/sync", g.requireAuth(g.handleSyncContacts))
	mux.HandleFunc("POST /v1/user/settings", g.requireAuth(g.handleSaveSettings))
	mux.HandleFunc("GET /v1/user/settings", g.requireAuth(g.handleLoadSettings))

	// Media — protected
	mux.HandleFunc("POST /v1/media/upload", g.requireAuth(g.handleMediaUpload))
	mux.HandleFunc("POST /v1/media/confirm", g.requireAuth(g.handleMediaConfirm))
	mux.HandleFunc("GET /v1/media/download/{mediaId}", g.requireAuth(g.handleMediaDownload))
	mux.HandleFunc("POST /v1/media/avatar/upload", g.requireAuth(g.handleAvatarUpload))

	// Backup — protected
	mux.HandleFunc("POST /v1/backup/upload", g.requireAuth(g.handleBackupUpload))
	mux.HandleFunc("POST /v1/backup/confirm", g.requireAuth(g.handleBackupConfirm))
	mux.HandleFunc("GET /v1/backup/latest", g.requireAuth(g.handleBackupLatest))
	mux.HandleFunc("GET /v1/backup/download", g.requireAuth(g.handleBackupDownload))
	mux.HandleFunc("DELETE /v1/backup", g.requireAuth(g.handleBackupDelete))

	// Bot — user-facing endpoints protected, bot-token endpoints public
	mux.HandleFunc("POST /v1/bot/register", g.requireAuth(g.handleBotRegister))
	mux.HandleFunc("GET /v1/bot/list", g.requireAuth(g.handleBotList))
	mux.HandleFunc("GET /v1/bot/{botId}", g.handleBotGet)
	mux.HandleFunc("POST /v1/bot/revoke", g.requireAuth(g.handleBotRevoke))
	mux.HandleFunc("POST /v1/bot/send", g.handleBotSend)
	mux.HandleFunc("POST /v1/bot/conversation/start", g.requireAuth(g.handleBotStartConv))
	mux.HandleFunc("GET /v1/bot/getUpdates", g.handleBotGetUpdates)
	mux.HandleFunc("POST /v1/bot/setWebhook", g.handleBotSetWebhook)
	mux.HandleFunc("POST /v1/bot/user-message", g.requireAuth(g.handleBotUserMessage))
	mux.HandleFunc("POST /v1/bot/callback", g.requireAuth(g.handleBotCallback))
	mux.HandleFunc("POST /v1/bot/sendMedia", g.handleBotSendMedia)
	mux.HandleFunc("POST /v1/bot/confirmMedia", g.handleBotConfirmMedia)
	mux.HandleFunc("POST /v1/bot/setMyCommands", g.handleBotSetCommands)
	mux.HandleFunc("GET /v1/bot/{botId}/commands", g.handleBotGetCommands)

	// Group — all protected
	mux.HandleFunc("POST /v1/group/create", g.requireAuth(g.handleGroupCreate))
	mux.HandleFunc("GET /v1/group/{groupId}", g.requireAuth(g.handleGroupGet))
	mux.HandleFunc("PUT /v1/group/{groupId}", g.requireAuth(g.handleGroupUpdate))
	mux.HandleFunc("DELETE /v1/group/{groupId}", g.requireAuth(g.handleGroupDelete))
	mux.HandleFunc("GET /v1/group/list", g.requireAuth(g.handleGroupList))
	mux.HandleFunc("POST /v1/group/{groupId}/members", g.requireAuth(g.handleGroupAddMember))
	mux.HandleFunc("DELETE /v1/group/{groupId}/members", g.requireAuth(g.handleGroupRemoveMember))
	mux.HandleFunc("PUT /v1/group/{groupId}/members/role", g.requireAuth(g.handleGroupUpdateRole))
	mux.HandleFunc("GET /v1/group/{groupId}/members", g.requireAuth(g.handleGroupGetMembers))
	mux.HandleFunc("POST /v1/group/{groupId}/leave", g.requireAuth(g.handleGroupLeave))
	mux.HandleFunc("POST /v1/group/{groupId}/invite", g.requireAuth(g.handleGroupCreateInvite))
	mux.HandleFunc("POST /v1/invite/{inviteId}/join", g.requireAuth(g.handleGroupJoinByInvite))
	mux.HandleFunc("DELETE /v1/invite/{inviteId}", g.requireAuth(g.handleGroupRevokeInvite))
	mux.HandleFunc("GET /v1/invite/{inviteId}", g.requireAuth(g.handleGroupGetInvite))

	return stripUserAgent(g.limiter.Middleware(stripMetadata(g.cors(mux))))
}

func (g *Gateway) cors(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		origin := r.Header.Get("Origin")
		if origin != "" && g.allowedOrigins[origin] {
			w.Header().Set("Access-Control-Allow-Origin", origin)
			w.Header().Set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS")
			w.Header().Set("Access-Control-Allow-Headers", "Content-Type, Authorization")
			w.Header().Set("Access-Control-Allow-Credentials", "true")
			w.Header().Set("Access-Control-Max-Age", "86400")
		}
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func grpcCtx(r *http.Request) context.Context {
	ctx := r.Context()
	if auth := r.Header.Get("Authorization"); auth != "" {
		ctx = metadata.NewOutgoingContext(ctx, metadata.Pairs("authorization", auth))
	}
	return ctx
}

var cookieDomain = func() string {
	d := os.Getenv("COOKIE_DOMAIN")
	if d == "" {
		d = ".koto.run"
	}
	return d
}()

func setSessionCookie(w http.ResponseWriter, token string) {
	http.SetCookie(w, &http.Cookie{
		Name:     "nova-session",
		Value:    token,
		Path:     "/",
		Domain:   cookieDomain,
		MaxAge:   86400,
		HttpOnly: true,
		Secure:   true,
		SameSite: http.SameSiteLaxMode,
	})
}

func clearSessionCookie(w http.ResponseWriter) {
	http.SetCookie(w, &http.Cookie{
		Name:     "nova-session",
		Value:    "",
		Path:     "/",
		Domain:   cookieDomain,
		MaxAge:   -1,
		HttpOnly: true,
		Secure:   true,
		SameSite: http.SameSiteLaxMode,
	})
}

func setRefreshCookie(w http.ResponseWriter, token string) {
	http.SetCookie(w, &http.Cookie{
		Name:     "nova-refresh",
		Value:    token,
		Path:     "/v1/auth/refresh",
		Domain:   cookieDomain,
		MaxAge:   30 * 86400,
		HttpOnly: true,
		Secure:   true,
		SameSite: http.SameSiteLaxMode,
	})
}

func clearRefreshCookie(w http.ResponseWriter) {
	http.SetCookie(w, &http.Cookie{
		Name:     "nova-refresh",
		Value:    "",
		Path:     "/v1/auth/refresh",
		Domain:   cookieDomain,
		MaxAge:   -1,
		HttpOnly: true,
		Secure:   true,
		SameSite: http.SameSiteLaxMode,
	})
}

func writeJSON(w http.ResponseWriter, code int, data any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(code)
	json.NewEncoder(w).Encode(data)
}

func writeErr(w http.ResponseWriter, err error) {
	st, _ := status.FromError(err)
	writeJSON(w, grpcToHTTP(st.Code()), map[string]string{"error": st.Message()})
}

// stripUserAgent replaces the original User-Agent with a generic value.
// Prevents device profiling by downstream services and logs.
func stripUserAgent(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		r.Header.Set("User-Agent", "NovaClient/1.0")
		next.ServeHTTP(w, r)
	})
}

func grpcToHTTP(c codes.Code) int {
	switch c {
	case codes.InvalidArgument:
		return http.StatusBadRequest
	case codes.NotFound:
		return http.StatusNotFound
	case codes.AlreadyExists:
		return http.StatusConflict
	case codes.Unauthenticated:
		return http.StatusUnauthorized
	case codes.PermissionDenied:
		return http.StatusForbidden
	case codes.FailedPrecondition:
		return http.StatusPreconditionFailed
	case codes.Unimplemented:
		return http.StatusNotImplemented
	default:
		return http.StatusInternalServerError
	}
}
