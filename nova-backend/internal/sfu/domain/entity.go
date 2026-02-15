package domain

import (
	"encoding/json"
	"time"
)

type Room struct {
	ID        string
	GroupID   string
	CreatorFp string
	CreatedAt time.Time
	MaxPeers  int
}

type RoomParticipant struct {
	Fingerprint string
	JoinedAt    time.Time
	Muted       bool
}

type RoomEvent struct {
	Type        string          `json:"type"`
	RoomID      string          `json:"roomId"`
	Fingerprint string          `json:"fingerprint,omitempty"`
	Payload     json.RawMessage `json:"payload,omitempty"`
}

type SignalMessage struct {
	Type        string          `json:"type"`
	RoomID      string          `json:"roomId"`
	Fingerprint string          `json:"fingerprint"`
	Target      string          `json:"target,omitempty"`
	SDP         string          `json:"sdp,omitempty"`
	Candidate   json.RawMessage `json:"candidate,omitempty"`
	Muted       bool            `json:"muted,omitempty"`
	TargetFp    string          `json:"targetFp,omitempty"`
}

const (
	EventJoin  = "join"
	EventLeave = "leave"
	EventMute  = "mute"
	EventKick  = "kick"

	TargetPublish   = "publish"
	TargetSubscribe = "subscribe"

	DefaultMaxPeers = 10
)
