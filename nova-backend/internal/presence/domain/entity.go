package domain

import "time"

type PresenceInfo struct {
	UserID    string
	Online    bool
	LastSeen  time.Time
	GatewayID string
}
