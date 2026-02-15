package domain

import "time"

type ConnState uint8

const (
	StateNew ConnState = iota
	StateUpgraded
	StateAuthenticated
)

type Connection struct {
	UserID      string
	DeviceID    string
	GatewayID   string
	State       ConnState
	ConnectedAt time.Time
}

type ActiveSession struct {
	GatewayID   string `json:"gw"`
	DeviceID    string `json:"dev"`
	ConnectedAt int64  `json:"ts"`
}
