package handler

import (
	"context"
	"encoding/binary"
	"io"
	"time"

	"github.com/gobwas/ws"
	"github.com/panjf2000/gnet/v2"
	"go.uber.org/zap"

	"github.com/novamsg/backend/internal/gateway/domain"
)

func readFrame(c gnet.Conn) (ws.OpCode, []byte, error) {
	buf, _ := c.Peek(-1)
	if len(buf) < 2 {
		return 0, nil, io.ErrUnexpectedEOF
	}

	op := ws.OpCode(buf[0] & 0x0F)
	masked := buf[1]&0x80 != 0
	length := uint64(buf[1] & 0x7F)

	offset := 2
	if length == 126 {
		if len(buf) < 4 {
			return 0, nil, io.ErrUnexpectedEOF
		}
		length = uint64(binary.BigEndian.Uint16(buf[2:4]))
		offset = 4
	} else if length == 127 {
		if len(buf) < 10 {
			return 0, nil, io.ErrUnexpectedEOF
		}
		length = binary.BigEndian.Uint64(buf[2:10])
		offset = 10
	}

	var mask [4]byte
	if masked {
		if len(buf) < offset+4 {
			return 0, nil, io.ErrUnexpectedEOF
		}
		copy(mask[:], buf[offset:offset+4])
		offset += 4
	}

	totalLen := offset + int(length)
	if len(buf) < totalLen {
		return 0, nil, io.ErrUnexpectedEOF
	}

	payload := make([]byte, length)
	copy(payload, buf[offset:totalLen])

	if masked {
		ws.Cipher(payload, mask, 0)
	}

	c.Discard(totalLen)
	return op, payload, nil
}

func writeFrame(c gnet.Conn, op ws.OpCode, payload []byte) error {
	frame := ws.NewFrame(op, true, payload)
	data, err := ws.CompileFrame(frame)
	if err != nil {
		return err
	}
	_, err = c.Write(data)
	return err
}

func (s *Server) handleAuth(c gnet.Conn, ctx *connContext) gnet.Action {
	op, payload, err := readFrame(c)
	if err != nil {
		return gnet.None
	}

	if op == ws.OpClose {
		return gnet.Close
	}
	if op == ws.OpPing {
		writeFrame(c, ws.OpPong, payload)
		return gnet.None
	}
	if op != ws.OpBinary && op != ws.OpText {
		return gnet.None
	}

	claims, err := s.jwt.Validate(string(payload))
	if err != nil {
		writeFrame(c, ws.OpClose, []byte{0x03, 0xF0})
		return gnet.Close
	}

	userID, _ := claims["sub"].(string)
	deviceID, _ := claims["dev"].(string)

	ctx.userID = userID
	ctx.deviceID = deviceID
	ctx.state = domain.StateAuthenticated

	bgCtx, cancel := context.WithTimeout(context.Background(), 2*time.Second)
	defer cancel()

	s.registry.Register(bgCtx, userID, &domain.ActiveSession{
		GatewayID:   s.gatewayID,
		DeviceID:    deviceID,
		ConnectedAt: time.Now().Unix(),
	})

	s.subscribeUser(c, ctx)

	s.log.Info("client authenticated", zap.String("user_id", userID))
	writeFrame(c, ws.OpText, []byte(`{"status":"ok"}`))
	return gnet.None
}

func (s *Server) handleFrame(c gnet.Conn, ctx *connContext) gnet.Action {
	op, payload, err := readFrame(c)
	if err != nil {
		return gnet.None
	}

	switch op {
	case ws.OpBinary:
		s.js.Publish(context.Background(), "chat.inbound."+ctx.userID, payload)
	case ws.OpPing:
		writeFrame(c, ws.OpPong, payload)
	case ws.OpClose:
		return gnet.Close
	}

	return gnet.None
}
