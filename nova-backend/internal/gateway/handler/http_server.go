package handler

import (
	"context"
	"encoding/json"
	"net/http"
	"os"
	"strings"
	"sync"
	"sync/atomic"
	"time"

	"github.com/gorilla/websocket"
	"github.com/nats-io/nats.go"
	"github.com/nats-io/nats.go/jetstream"
	"go.uber.org/zap"

	presencepb "github.com/novamsg/backend/api/proto/presence"
	"github.com/novamsg/backend/internal/auth/usecase"
	"github.com/novamsg/backend/internal/gateway/domain"
)

const maxMessageSize = 64 * 1024 // 64 KB

var allowedWsOrigins = func() map[string]bool {
	m := map[string]bool{
		"https://koto.run":     true,
		"https://web.koto.run": true,
	}
	for _, o := range strings.Split(os.Getenv("WS_ALLOWED_ORIGINS"), ",") {
		o = strings.TrimSpace(o)
		if o != "" {
			m[o] = true
		}
	}
	return m
}()

var upgrader = websocket.Upgrader{
	ReadBufferSize:  4096,
	WriteBufferSize: 4096,
	CheckOrigin: func(r *http.Request) bool {
		origin := r.Header.Get("Origin")
		if origin == "" {
			return true
		}
		return allowedWsOrigins[origin]
	},
}

type HTTPServer struct {
	gatewayID string
	connCount atomic.Int64
	jwt       *usecase.JWTIssuer
	registry  domain.SessionRegistry
	presence  presencepb.PresenceServiceClient
	nc        *nats.Conn
	js        jetstream.JetStream
	log       *zap.Logger
}

func NewHTTPServer(
	gatewayID string,
	jwt *usecase.JWTIssuer,
	registry domain.SessionRegistry,
	presence presencepb.PresenceServiceClient,
	nc *nats.Conn,
	js jetstream.JetStream,
	log *zap.Logger,
) *HTTPServer {
	return &HTTPServer{
		gatewayID: gatewayID,
		jwt:       jwt,
		registry:  registry,
		presence:  presence,
		nc:        nc,
		js:        js,
		log:       log,
	}
}

func (s *HTTPServer) Handler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("/", s.handleWS)
	return mux
}

func (s *HTTPServer) ConnCount() int64 {
	return s.connCount.Load()
}

func (s *HTTPServer) handleWS(w http.ResponseWriter, r *http.Request) {
	conn, err := upgrader.Upgrade(w, r, nil)
	if err != nil {
		s.log.Warn("ws upgrade failed", zap.Error(err))
		return
	}
	s.connCount.Add(1)
	defer s.connCount.Add(-1)

	s.log.Debug("ws connected")
	s.serveConn(conn)
}

func (s *HTTPServer) serveConn(conn *websocket.Conn) {
	defer conn.Close()
	conn.SetReadLimit(maxMessageSize)

	conn.SetReadDeadline(time.Now().Add(10 * time.Second))
	mt, payload, err := conn.ReadMessage()
	if err != nil {
		s.log.Debug("auth read failed", zap.Error(err))
		return
	}

	var token string
	if mt == websocket.TextMessage || mt == websocket.BinaryMessage {
		token = string(payload)
	}

	claims, err := s.jwt.Validate(token)
	if err != nil {
		conn.WriteControl(
			websocket.CloseMessage,
			websocket.FormatCloseMessage(4000, "auth failed"),
			time.Now().Add(time.Second),
		)
		return
	}

	userID, _ := claims["sub"].(string)
	deviceID, _ := claims["dev"].(string)

	bgCtx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	s.registry.Register(bgCtx, userID, &domain.ActiveSession{
		GatewayID:   s.gatewayID,
		DeviceID:    deviceID,
		ConnectedAt: time.Now().Unix(),
	})
	cancel()

	s.setPresence(userID, true)

	conn.WriteMessage(websocket.TextMessage, []byte(`{"status":"ok"}`))

	conn.SetReadDeadline(time.Now().Add(ConnTimeout))
	conn.SetPongHandler(func(_ string) error {
		conn.SetReadDeadline(time.Now().Add(ConnTimeout))
		return nil
	})

	s.log.Info("client authenticated", zap.String("user_id", userID))

	var writeMu sync.Mutex
	sub, err := s.nc.Subscribe("chat.messages."+userID, func(msg *nats.Msg) {
		s.log.Info("nats msg received", zap.String("user_id", userID), zap.Int("bytes", len(msg.Data)), zap.String("subject", msg.Subject))
		writeMu.Lock()
		defer writeMu.Unlock()
		if err := conn.WriteMessage(websocket.BinaryMessage, msg.Data); err != nil {
			s.log.Debug("write to client failed", zap.String("user_id", userID), zap.Error(err))
			conn.Close()
		}
	})
	if err != nil {
		s.log.Error("nats subscribe failed", zap.String("user_id", userID), zap.Error(err))
		return
	}
	defer sub.Unsubscribe()

	s.log.Info("subscribed to messages", zap.String("user_id", userID))

	defer func() {
		s.setPresence(userID, false)
		ctx, c := context.WithTimeout(context.Background(), 2*time.Second)
		defer c()
		s.registry.Unregister(ctx, userID, deviceID)
	}()

	done := make(chan struct{})
	defer close(done)
	go func() {
		pingTicker := time.NewTicker(PingInterval)
		presenceTicker := time.NewTicker(PresenceHeartbeat)
		defer pingTicker.Stop()
		defer presenceTicker.Stop()
		for {
			select {
			case <-pingTicker.C:
				writeMu.Lock()
				err := conn.WriteControl(websocket.PingMessage, pingPayload, time.Now().Add(5*time.Second))
				writeMu.Unlock()
				if err != nil {
					return
				}
			case <-presenceTicker.C:
				s.setPresence(userID, true)
			case <-done:
				return
			}
		}
	}()

	for {
		mt, payload, err := conn.ReadMessage()
		if err != nil {
			break
		}
		conn.SetReadDeadline(time.Now().Add(ConnTimeout))
		switch mt {
		case websocket.TextMessage:
			s.handleClientText(userID, payload)
		case websocket.BinaryMessage:
			s.js.Publish(context.Background(), "chat.inbound."+userID, payload)
		case websocket.CloseMessage:
			return
		}
	}
}

func (s *HTTPServer) setPresence(userID string, online bool) {
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()
	if _, err := s.presence.SetStatus(ctx, &presencepb.SetStatusRequest{
		UserId:    userID,
		Online:    online,
		GatewayId: s.gatewayID,
	}); err != nil {
		s.log.Warn("presence update failed", zap.String("user_id", userID), zap.Bool("online", online), zap.Error(err))
	}
}

func (s *HTTPServer) handleClientText(senderID string, payload []byte) {
	var msg struct {
		Type      string   `json:"type"`
		ChatID    string   `json:"chatId"`
		RoomID    string   `json:"roomId"`
		AvatarURL string   `json:"avatarUrl"`
		Contacts  []string `json:"contacts"`
	}
	if err := json.Unmarshal(payload, &msg); err != nil {
		return
	}
	switch msg.Type {
	case "typing":
		if msg.ChatID == "" {
			return
		}
		evt, _ := json.Marshal(map[string]string{
			"type":        "typing",
			"fingerprint": senderID,
		})
		s.nc.Publish("chat.messages."+msg.ChatID, evt)
	case "avatar_update":
		if len(msg.Contacts) == 0 {
			return
		}
		evt, _ := json.Marshal(map[string]string{
			"type":        "avatar_update",
			"fingerprint": senderID,
			"avatarUrl":   msg.AvatarURL,
		})
		for _, contactID := range msg.Contacts {
			s.nc.Publish("chat.messages."+contactID, evt)
		}
	case "call:offer", "call:answer", "call:ice", "call:end",
		"call:reject", "call:busy", "call:ice-restart":
		if msg.ChatID == "" {
			return
		}
		target := msg.ChatID
		var raw map[string]interface{}
		if err := json.Unmarshal(payload, &raw); err == nil {
			raw["chatId"] = senderID
			raw["fingerprint"] = senderID
			if patched, err := json.Marshal(raw); err == nil {
				payload = patched
			}
		}
		s.nc.Publish("chat.messages."+target, payload)
	case "away":
		s.setPresence(senderID, false)
	case "active":
		s.setPresence(senderID, true)
	case "group_call:join", "group_call:leave", "group_call:offer",
		"group_call:answer", "group_call:ice", "group_call:mute", "group_call:kick":
		if msg.RoomID == "" {
			return
		}
		action := strings.TrimPrefix(msg.Type, "group_call:")
		s.nc.Publish("sfu.signal."+msg.RoomID+"."+action, payload)
	}
}
