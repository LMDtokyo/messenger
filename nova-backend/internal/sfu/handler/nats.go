package handler

import (
	"context"
	"encoding/json"
	"sync"

	"github.com/nats-io/nats.go"
	"github.com/pion/webrtc/v4"
	"go.uber.org/zap"

	"github.com/novamsg/backend/internal/sfu/domain"
	sfurouter "github.com/novamsg/backend/internal/sfu/router"
	"github.com/novamsg/backend/internal/sfu/usecase"
)

type peerState struct {
	publishPC   *webrtc.PeerConnection
	subscribePC *webrtc.PeerConnection
	done        chan struct{}
}

type roomState struct {
	peers map[string]*peerState
	mu    sync.Mutex
}

type NATSHandler struct {
	nc         *nats.Conn
	createRoom *usecase.CreateRoom
	joinRoom   *usecase.JoinRoom
	leaveRoom  *usecase.LeaveRoom
	router     *sfurouter.Router
	rooms      map[string]*roomState
	mu         sync.Mutex
	iceConfig  webrtc.Configuration
	log        *zap.Logger
}

func NewNATSHandler(
	nc *nats.Conn,
	createRoom *usecase.CreateRoom,
	joinRoom *usecase.JoinRoom,
	leaveRoom *usecase.LeaveRoom,
	router *sfurouter.Router,
	log *zap.Logger,
) *NATSHandler {
	return &NATSHandler{
		nc:         nc,
		createRoom: createRoom,
		joinRoom:   joinRoom,
		leaveRoom:  leaveRoom,
		router:     router,
		rooms:      make(map[string]*roomState),
		iceConfig: webrtc.Configuration{
			ICEServers: []webrtc.ICEServer{
				{URLs: []string{"stun:stun.l.google.com:19302"}},
			},
		},
		log: log,
	}
}

func (h *NATSHandler) Subscribe() error {
	subjects := []struct {
		subject string
		handler nats.MsgHandler
	}{
		{"sfu.signal.*.join", h.handleJoin},
		{"sfu.signal.*.leave", h.handleLeave},
		{"sfu.signal.*.offer", h.handleOffer},
		{"sfu.signal.*.answer", h.handleAnswer},
		{"sfu.signal.*.ice", h.handleIce},
		{"sfu.signal.*.mute", h.handleMute},
		{"sfu.signal.*.kick", h.handleKick},
	}
	for _, s := range subjects {
		if _, err := h.nc.Subscribe(s.subject, s.handler); err != nil {
			return err
		}
	}
	h.log.Info("subscribed to SFU signal subjects")
	return nil
}

func (h *NATSHandler) handleJoin(msg *nats.Msg) {
	var sig domain.SignalMessage
	if err := json.Unmarshal(msg.Data, &sig); err != nil {
		return
	}

	ctx := context.Background()
	out, err := h.joinRoom.Execute(ctx, usecase.JoinRoomInput{
		RoomID:      sig.RoomID,
		Fingerprint: sig.Fingerprint,
	})
	if err != nil {
		h.log.Warn("join failed", zap.String("room", sig.RoomID), zap.Error(err))
		return
	}

	pubPC, err := webrtc.NewPeerConnection(h.iceConfig)
	if err != nil {
		h.log.Error("publish PC creation failed", zap.Error(err))
		return
	}

	subPC, err := webrtc.NewPeerConnection(h.iceConfig)
	if err != nil {
		pubPC.Close()
		h.log.Error("subscribe PC creation failed", zap.Error(err))
		return
	}

	h.router.AddPublisher(sig.Fingerprint, pubPC)

	for _, p := range out.Participants {
		if p.Fingerprint == sig.Fingerprint {
			continue
		}
		h.router.AddSubscriber(p.Fingerprint, sig.Fingerprint, subPC)
		h.addSubscriberTrackToExisting(sig.RoomID, p.Fingerprint, sig.Fingerprint)
	}

	h.mu.Lock()
	rs, ok := h.rooms[sig.RoomID]
	if !ok {
		rs = &roomState{peers: make(map[string]*peerState)}
		h.rooms[sig.RoomID] = rs
	}
	h.mu.Unlock()

	rs.mu.Lock()
	rs.peers[sig.Fingerprint] = &peerState{
		publishPC:   pubPC,
		subscribePC: subPC,
		done:        make(chan struct{}),
	}
	rs.mu.Unlock()

	h.setupICECallbacks(pubPC, sig.RoomID, sig.Fingerprint, domain.TargetPublish)
	h.setupICECallbacks(subPC, sig.RoomID, sig.Fingerprint, domain.TargetSubscribe)

	h.broadcastEvent(sig.RoomID, sig.Fingerprint, domain.EventJoin)
}

func (h *NATSHandler) handleLeave(msg *nats.Msg) {
	var sig domain.SignalMessage
	if err := json.Unmarshal(msg.Data, &sig); err != nil {
		return
	}

	h.removeParticipant(sig.RoomID, sig.Fingerprint)

	ctx := context.Background()
	h.leaveRoom.Execute(ctx, usecase.LeaveRoomInput{
		RoomID:      sig.RoomID,
		Fingerprint: sig.Fingerprint,
	})

	h.broadcastEvent(sig.RoomID, sig.Fingerprint, domain.EventLeave)
}

func (h *NATSHandler) handleOffer(msg *nats.Msg) {
	var sig domain.SignalMessage
	if err := json.Unmarshal(msg.Data, &sig); err != nil {
		return
	}

	pc := h.getPeerConnection(sig.RoomID, sig.Fingerprint, sig.Target)
	if pc == nil {
		return
	}

	offer := webrtc.SessionDescription{Type: webrtc.SDPTypeOffer, SDP: sig.SDP}
	if err := pc.SetRemoteDescription(offer); err != nil {
		h.log.Warn("set remote desc failed", zap.Error(err))
		return
	}

	answer, err := pc.CreateAnswer(nil)
	if err != nil {
		h.log.Warn("create answer failed", zap.Error(err))
		return
	}

	if err := pc.SetLocalDescription(answer); err != nil {
		h.log.Warn("set local desc failed", zap.Error(err))
		return
	}

	resp, _ := json.Marshal(domain.SignalMessage{
		Type:        "group_call:answer",
		RoomID:      sig.RoomID,
		Fingerprint: sig.Fingerprint,
		Target:      sig.Target,
		SDP:         answer.SDP,
	})
	h.nc.Publish("sfu.client."+sig.Fingerprint, resp)
}

func (h *NATSHandler) handleAnswer(msg *nats.Msg) {
	var sig domain.SignalMessage
	if err := json.Unmarshal(msg.Data, &sig); err != nil {
		return
	}

	pc := h.getPeerConnection(sig.RoomID, sig.Fingerprint, sig.Target)
	if pc == nil {
		return
	}

	answer := webrtc.SessionDescription{Type: webrtc.SDPTypeAnswer, SDP: sig.SDP}
	pc.SetRemoteDescription(answer)
}

func (h *NATSHandler) handleIce(msg *nats.Msg) {
	var sig domain.SignalMessage
	if err := json.Unmarshal(msg.Data, &sig); err != nil {
		return
	}

	pc := h.getPeerConnection(sig.RoomID, sig.Fingerprint, sig.Target)
	if pc == nil {
		return
	}

	var candidate webrtc.ICECandidateInit
	if err := json.Unmarshal(sig.Candidate, &candidate); err != nil {
		return
	}
	pc.AddICECandidate(candidate)
}

func (h *NATSHandler) handleMute(msg *nats.Msg) {
	var sig domain.SignalMessage
	if err := json.Unmarshal(msg.Data, &sig); err != nil {
		return
	}
	h.router.SetMuted(sig.Fingerprint, sig.Muted)
	h.broadcastEvent(sig.RoomID, sig.Fingerprint, domain.EventMute)
}

func (h *NATSHandler) handleKick(msg *nats.Msg) {
	var sig domain.SignalMessage
	if err := json.Unmarshal(msg.Data, &sig); err != nil {
		return
	}
	if sig.TargetFp == "" {
		return
	}
	h.removeParticipant(sig.RoomID, sig.TargetFp)
	h.leaveRoom.Execute(context.Background(), usecase.LeaveRoomInput{
		RoomID:      sig.RoomID,
		Fingerprint: sig.TargetFp,
	})

	kickEvt, _ := json.Marshal(domain.RoomEvent{
		Type:        domain.EventKick,
		RoomID:      sig.RoomID,
		Fingerprint: sig.TargetFp,
	})
	h.nc.Publish("sfu.client."+sig.TargetFp, kickEvt)
	h.broadcastEvent(sig.RoomID, sig.TargetFp, domain.EventLeave)
}

func (h *NATSHandler) getPeerConnection(roomID, fp, target string) *webrtc.PeerConnection {
	h.mu.Lock()
	rs, ok := h.rooms[roomID]
	h.mu.Unlock()
	if !ok {
		return nil
	}
	rs.mu.Lock()
	defer rs.mu.Unlock()
	ps, ok := rs.peers[fp]
	if !ok {
		return nil
	}
	if target == domain.TargetSubscribe {
		return ps.subscribePC
	}
	return ps.publishPC
}

func (h *NATSHandler) removeParticipant(roomID, fp string) {
	h.router.RemoveParticipant(fp)

	h.mu.Lock()
	rs, ok := h.rooms[roomID]
	h.mu.Unlock()
	if !ok {
		return
	}

	rs.mu.Lock()
	if ps, ok := rs.peers[fp]; ok {
		close(ps.done)
		ps.publishPC.Close()
		ps.subscribePC.Close()
		delete(rs.peers, fp)
	}
	rs.mu.Unlock()
}

func (h *NATSHandler) addSubscriberTrackToExisting(roomID, existingFp, newFp string) {
	h.mu.Lock()
	rs, ok := h.rooms[roomID]
	h.mu.Unlock()
	if !ok {
		return
	}

	rs.mu.Lock()
	ps, ok := rs.peers[existingFp]
	rs.mu.Unlock()
	if !ok || ps.subscribePC == nil {
		return
	}

	h.router.AddSubscriber(newFp, existingFp, ps.subscribePC)
}

func (h *NATSHandler) setupICECallbacks(pc *webrtc.PeerConnection, roomID, fp, target string) {
	pc.OnICECandidate(func(c *webrtc.ICECandidate) {
		if c == nil {
			return
		}
		cand := c.ToJSON()
		candJSON, _ := json.Marshal(cand)
		msg, _ := json.Marshal(domain.SignalMessage{
			Type:        "group_call:ice",
			RoomID:      roomID,
			Fingerprint: fp,
			Target:      target,
			Candidate:   candJSON,
		})
		h.nc.Publish("sfu.client."+fp, msg)
	})
}

func (h *NATSHandler) broadcastEvent(roomID, fp, eventType string) {
	h.mu.Lock()
	rs, ok := h.rooms[roomID]
	h.mu.Unlock()
	if !ok {
		return
	}

	evt, _ := json.Marshal(domain.RoomEvent{
		Type:        eventType,
		RoomID:      roomID,
		Fingerprint: fp,
	})

	rs.mu.Lock()
	defer rs.mu.Unlock()
	for peerFp := range rs.peers {
		if peerFp == fp {
			continue
		}
		h.nc.Publish("sfu.client."+peerFp, evt)
	}
}
