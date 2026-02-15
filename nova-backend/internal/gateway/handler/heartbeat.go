package handler

import "time"

const (
	PingInterval      = 20 * time.Second
	ConnTimeout       = 60 * time.Second
	TickInterval      = 20 * time.Second
	SessionRefresh    = 4 * time.Minute
	PresenceHeartbeat = 2 * time.Minute
)

var pingPayload = []byte("nova")
