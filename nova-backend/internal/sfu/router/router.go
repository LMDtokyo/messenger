package router

import (
	"sync"

	"github.com/pion/webrtc/v4"
	"go.uber.org/zap"

	"github.com/novamsg/backend/internal/sfu/usecase"
)

type subscriberEntry struct {
	track *webrtc.TrackLocalStaticRTP
}

type publisherEntry struct {
	subscribers map[string]*subscriberEntry
	mu          sync.RWMutex
	done        chan struct{}
	muted       bool
}

type Router struct {
	publishers map[string]*publisherEntry
	mu         sync.RWMutex
	forward    *usecase.ForwardMedia
	log        *zap.Logger
}

func New(forward *usecase.ForwardMedia, log *zap.Logger) *Router {
	return &Router{
		publishers: make(map[string]*publisherEntry),
		forward:    forward,
		log:        log,
	}
}

func (r *Router) AddPublisher(fp string, pc *webrtc.PeerConnection) {
	r.mu.Lock()
	entry := &publisherEntry{
		subscribers: make(map[string]*subscriberEntry),
		done:        make(chan struct{}),
	}
	r.publishers[fp] = entry
	r.mu.Unlock()

	pc.OnTrack(func(remote *webrtc.TrackRemote, _ *webrtc.RTPReceiver) {
		r.log.Info("publisher track received",
			zap.String("publisher", fp),
			zap.String("codec", remote.Codec().MimeType),
		)

		entry.mu.RLock()
		subs := make([]*webrtc.TrackLocalStaticRTP, 0, len(entry.subscribers))
		for _, s := range entry.subscribers {
			subs = append(subs, s.track)
		}
		entry.mu.RUnlock()

		r.forward.Forward(remote, subs, &entry.mu, entry.done)
	})
}

func (r *Router) AddSubscriber(publisherFp, subscriberFp string, pc *webrtc.PeerConnection) (*webrtc.TrackLocalStaticRTP, error) {
	track, err := webrtc.NewTrackLocalStaticRTP(
		webrtc.RTPCodecCapability{MimeType: webrtc.MimeTypeOpus},
		"audio-"+publisherFp,
		"sfu-"+publisherFp,
	)
	if err != nil {
		return nil, err
	}

	if _, err := pc.AddTrack(track); err != nil {
		return nil, err
	}

	r.mu.RLock()
	pub, ok := r.publishers[publisherFp]
	r.mu.RUnlock()

	if ok {
		pub.mu.Lock()
		pub.subscribers[subscriberFp] = &subscriberEntry{track: track}
		pub.mu.Unlock()
	}

	return track, nil
}

func (r *Router) RemoveParticipant(fp string) {
	r.mu.Lock()
	if pub, ok := r.publishers[fp]; ok {
		close(pub.done)
		delete(r.publishers, fp)
	}
	r.mu.Unlock()

	r.mu.RLock()
	for _, pub := range r.publishers {
		pub.mu.Lock()
		delete(pub.subscribers, fp)
		pub.mu.Unlock()
	}
	r.mu.RUnlock()
}

func (r *Router) SetMuted(fp string, muted bool) {
	r.mu.RLock()
	pub, ok := r.publishers[fp]
	r.mu.RUnlock()
	if ok {
		pub.mu.Lock()
		pub.muted = muted
		pub.mu.Unlock()
	}
}

func (r *Router) GetPublisherFingerprints() []string {
	r.mu.RLock()
	defer r.mu.RUnlock()
	fps := make([]string, 0, len(r.publishers))
	for fp := range r.publishers {
		fps = append(fps, fp)
	}
	return fps
}
