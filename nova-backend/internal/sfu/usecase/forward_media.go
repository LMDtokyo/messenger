package usecase

import (
	"io"
	"sync"

	"github.com/pion/rtp"
	"github.com/pion/webrtc/v4"
	"go.uber.org/zap"
)

type ForwardMedia struct {
	log *zap.Logger
}

func NewForwardMedia(log *zap.Logger) *ForwardMedia {
	return &ForwardMedia{log: log}
}

func (uc *ForwardMedia) Forward(
	source *webrtc.TrackRemote,
	subscribers []*webrtc.TrackLocalStaticRTP,
	mu *sync.RWMutex,
	done <-chan struct{},
) {
	buf := make([]byte, 1500)
	for {
		select {
		case <-done:
			return
		default:
		}

		n, _, err := source.Read(buf)
		if err != nil {
			if err != io.EOF {
				uc.log.Debug("track read ended", zap.Error(err))
			}
			return
		}

		pkt := &rtp.Packet{}
		if err := pkt.Unmarshal(buf[:n]); err != nil {
			continue
		}

		mu.RLock()
		for _, sub := range subscribers {
			if writeErr := sub.WriteRTP(pkt); writeErr != nil {
				if writeErr != io.ErrClosedPipe {
					uc.log.Debug("subscriber write failed", zap.Error(writeErr))
				}
			}
		}
		mu.RUnlock()
	}
}
