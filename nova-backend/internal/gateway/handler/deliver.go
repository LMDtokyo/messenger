package handler

import (
	"github.com/gobwas/ws"
	"github.com/nats-io/nats.go"
	"github.com/panjf2000/gnet/v2"
	"go.uber.org/zap"
)

func (s *Server) subscribeUser(c gnet.Conn, ctx *connContext) {
	subject := "chat.messages." + ctx.userID

	sub, err := s.nc.Subscribe(subject, func(msg *nats.Msg) {
		if err := writeFrame(c, ws.OpBinary, msg.Data); err != nil {
			s.log.Warn("write to client failed, closing",
				zap.String("user_id", ctx.userID),
				zap.Error(err),
			)
			c.Close()
		}
	})
	if err != nil {
		s.log.Error("failed to subscribe",
			zap.String("user_id", ctx.userID),
			zap.String("subject", subject),
			zap.Error(err),
		)
		return
	}

	ctx.natsSub = sub
	s.log.Info("subscribed to messages",
		zap.String("user_id", ctx.userID),
		zap.String("subject", subject),
	)
}
