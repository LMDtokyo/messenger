package region

import (
	"context"
	"encoding/json"
	"math"
	"net/http"
	"sync"
	"time"

	"go.uber.org/zap"
)

type SFURegion struct {
	ID       string  `json:"id"`
	Name     string  `json:"name"`
	Endpoint string  `json:"endpoint"`
	PingURL  string  `json:"pingUrl"`
	Lat      float64 `json:"lat"`
	Lng      float64 `json:"lng"`
}

type Selector struct {
	regions []SFURegion
	selfID  string
	log     *zap.Logger
}

func NewSelector(selfID string, regions []SFURegion, log *zap.Logger) *Selector {
	return &Selector{
		regions: regions,
		selfID:  selfID,
		log:     log,
	}
}

func (s *Selector) Regions() []SFURegion {
	return s.regions
}

func (s *Selector) ByID(id string) *SFURegion {
	for i := range s.regions {
		if s.regions[i].ID == id {
			return &s.regions[i]
		}
	}
	return nil
}

func (s *Selector) NearestByCoords(lat, lng float64) *SFURegion {
	if len(s.regions) == 0 {
		return nil
	}
	best := &s.regions[0]
	bestDist := haversine(lat, lng, best.Lat, best.Lng)
	for i := 1; i < len(s.regions); i++ {
		d := haversine(lat, lng, s.regions[i].Lat, s.regions[i].Lng)
		if d < bestDist {
			bestDist = d
			best = &s.regions[i]
		}
	}
	return best
}

func (s *Selector) NearestByRTT(ctx context.Context) *SFURegion {
	if len(s.regions) == 0 {
		return nil
	}

	type result struct {
		idx int
		rtt time.Duration
	}

	var wg sync.WaitGroup
	results := make(chan result, len(s.regions))

	for i, r := range s.regions {
		wg.Add(1)
		go func(idx int, pingURL string) {
			defer wg.Done()
			rtt := pingRegion(ctx, pingURL)
			results <- result{idx: idx, rtt: rtt}
		}(i, r.PingURL)
	}

	go func() {
		wg.Wait()
		close(results)
	}()

	bestIdx := 0
	bestRTT := time.Duration(math.MaxInt64)
	for r := range results {
		if r.rtt < bestRTT {
			bestRTT = r.rtt
			bestIdx = r.idx
		}
	}

	s.log.Debug("region RTT selection",
		zap.String("selected", s.regions[bestIdx].ID),
		zap.Duration("rtt", bestRTT),
	)
	return &s.regions[bestIdx]
}

func (s *Selector) ServeRegions(w http.ResponseWriter, _ *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(s.regions)
}

func (s *Selector) ServePing(w http.ResponseWriter, _ *http.Request) {
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{"region": s.selfID, "status": "ok"})
}

func pingRegion(ctx context.Context, url string) time.Duration {
	req, err := http.NewRequestWithContext(ctx, http.MethodHead, url, nil)
	if err != nil {
		return time.Duration(math.MaxInt64)
	}
	start := time.Now()
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		return time.Duration(math.MaxInt64)
	}
	resp.Body.Close()
	return time.Since(start)
}

func haversine(lat1, lng1, lat2, lng2 float64) float64 {
	const r = 6371
	dLat := (lat2 - lat1) * math.Pi / 180
	dLng := (lng2 - lng1) * math.Pi / 180
	a := math.Sin(dLat/2)*math.Sin(dLat/2) +
		math.Cos(lat1*math.Pi/180)*math.Cos(lat2*math.Pi/180)*
			math.Sin(dLng/2)*math.Sin(dLng/2)
	return r * 2 * math.Atan2(math.Sqrt(a), math.Sqrt(1-a))
}
