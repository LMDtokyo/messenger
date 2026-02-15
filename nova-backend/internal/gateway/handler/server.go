package handler

import (
	"context"
	"sync"
	"sync/atomic"
	"time"

	"github.com/gobwas/ws"
	"github.com/nats-io/nats.go"
	"github.com/nats-io/nats.go/jetstream"
	"github.com/panjf2000/gnet/v2"
	"go.uber.org/zap"

	"github.com/novamsg/backend/internal/auth/usecase"
	"github.com/novamsg/backend/internal/gateway/domain"
)

type Server struct {
	gnet.BuiltinEventEngine
	eng         gnet.Engine
	gatewayID   string
	connections sync.Map
	connCount   atomic.Int64
	jwt         *usecase.JWTIssuer
	registry    domain.SessionRegistry
	nc          *nats.Conn
	js          jetstream.JetStream
	log         *zap.Logger
}

type connContext struct {
	conn         gnet.Conn
	state        domain.ConnState
	userID       string
	deviceID     string
	natsSub      *nats.Subscription
	lastActivity atomic.Int64
}

func NewServer(
	gatewayID string,
	jwt *usecase.JWTIssuer,
	registry domain.SessionRegistry,
	nc *nats.Conn,
	js jetstream.JetStream,
	log *zap.Logger,
) *Server {
	return &Server{
		gatewayID: gatewayID,
		jwt:       jwt,
		registry:  registry,
		nc:        nc,
		js:        js,
		log:       log,
	}
}

func (s *Server) OnBoot(eng gnet.Engine) gnet.Action {
	s.eng = eng
	s.log.Info("ws gateway started", zap.String("gateway_id", s.gatewayID))
	return gnet.None
}

func (s *Server) OnShutdown(_ gnet.Engine) {
	s.log.Info("ws gateway shutting down")
	s.connections.Range(func(key, val any) bool {
		ctx := val.(*connContext)
		s.cleanupConn(ctx)
		return true
	})
}

func (s *Server) OnOpen(c gnet.Conn) ([]byte, gnet.Action) {
	ctx := &connContext{conn: c, state: domain.StateNew}
	ctx.lastActivity.Store(time.Now().UnixNano())
	s.connections.Store(c.Fd(), ctx)
	s.connCount.Add(1)
	return nil, gnet.None
}

func (s *Server) OnClose(c gnet.Conn, _ error) gnet.Action {
	if val, ok := s.connections.LoadAndDelete(c.Fd()); ok {
		ctx := val.(*connContext)
		s.cleanupConn(ctx)
		s.connCount.Add(-1)
	}
	return gnet.None
}

func (s *Server) OnTraffic(c gnet.Conn) gnet.Action {
	val, ok := s.connections.Load(c.Fd())
	if !ok {
		return gnet.Close
	}
	ctx := val.(*connContext)
	ctx.lastActivity.Store(time.Now().UnixNano())

	switch ctx.state {
	case domain.StateNew:
		return s.handleUpgrade(c, ctx)
	case domain.StateUpgraded:
		return s.handleAuth(c, ctx)
	case domain.StateAuthenticated:
		return s.handleFrame(c, ctx)
	}
	return gnet.Close
}

func (s *Server) OnTick() (time.Duration, gnet.Action) {
	now := time.Now().UnixNano()
	timeout := ConnTimeout.Nanoseconds()

	s.connections.Range(func(_, val any) bool {
		ctx := val.(*connContext)
		if ctx.state != domain.StateAuthenticated {
			return true
		}
		if now-ctx.lastActivity.Load() > timeout {
			s.log.Info("closing idle connection", zap.String("user_id", ctx.userID))
			ctx.conn.Close()
			return true
		}
		writeFrame(ctx.conn, ws.OpPing, pingPayload)
		return true
	})

	s.log.Info("gateway stats", zap.Int64("connections", s.connCount.Load()))
	return TickInterval, gnet.None
}

func (s *Server) Stop() {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	s.eng.Stop(ctx)
}

func (s *Server) cleanupConn(ctx *connContext) {
	if ctx.natsSub != nil {
		ctx.natsSub.Unsubscribe()
	}
	if ctx.userID != "" {
		bgCtx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
		defer cancel()
		s.registry.Unregister(bgCtx, ctx.userID, ctx.deviceID)
	}
}
