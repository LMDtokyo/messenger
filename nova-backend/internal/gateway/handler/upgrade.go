package handler

import (
	"bufio"
	"bytes"
	"crypto/sha1"
	"encoding/base64"
	"net/http"

	"github.com/panjf2000/gnet/v2"
	"go.uber.org/zap"

	"github.com/novamsg/backend/internal/gateway/domain"
)

const websocketGUID = "258EAFA5-E914-47DA-95CA-5AB5DC11BE65"

func (s *Server) handleUpgrade(c gnet.Conn, ctx *connContext) gnet.Action {
	buf, _ := c.Peek(-1)
	if len(buf) == 0 {
		return gnet.None
	}

	if !bytes.Contains(buf, []byte("\r\n\r\n")) {
		return gnet.None
	}

	reader := bufio.NewReader(bytes.NewReader(buf))
	req, err := http.ReadRequest(reader)
	if err != nil {
		s.log.Warn("invalid http request", zap.Error(err))
		return gnet.Close
	}

	if req.Header.Get("Upgrade") != "websocket" {
		c.Write([]byte("HTTP/1.1 400 Bad Request\r\n\r\n"))
		return gnet.Close
	}

	wsKey := req.Header.Get("Sec-WebSocket-Key")
	if wsKey == "" {
		c.Write([]byte("HTTP/1.1 400 Bad Request\r\n\r\n"))
		return gnet.Close
	}

	acceptKey := computeAcceptKey(wsKey)
	s.log.Debug("ws upgrade")

	resp := "HTTP/1.1 101 Switching Protocols\r\n" +
		"Upgrade: websocket\r\n" +
		"Connection: Upgrade\r\n" +
		"Sec-WebSocket-Accept: " + acceptKey + "\r\n\r\n"

	c.Write([]byte(resp))
	c.Discard(-1)

	ctx.state = domain.StateUpgraded
	return gnet.None
}

func computeAcceptKey(key string) string {
	h := sha1.New()
	h.Write([]byte(key))
	h.Write([]byte(websocketGUID))
	return base64.StdEncoding.EncodeToString(h.Sum(nil))
}
