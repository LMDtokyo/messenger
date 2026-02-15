package apigateway

import (
	"net"
	"net/http"
	"strings"
	"sync"
	"time"
)

type rateRule struct {
	limit  int
	window time.Duration
}

var endpointRules = map[string]rateRule{
	"POST /v1/auth/register":          {limit: 3, window: time.Hour},
	"POST /v1/auth/challenge":         {limit: 6, window: time.Minute},
	"POST /v1/auth/verify":            {limit: 6, window: time.Minute},
	"POST /v1/auth/refresh":           {limit: 10, window: time.Minute},
	"GET /v1/auth/sessions":           {limit: 10, window: time.Minute},
	"DELETE /v1/auth/sessions":        {limit: 10, window: time.Minute},
	"POST /v1/auth/delete":            {limit: 3, window: time.Hour},
	"POST /v1/chat/send":              {limit: 100, window: time.Minute},
	"GET /v1/chat/history":            {limit: 60, window: time.Minute},
	"GET /v1/chat/search":             {limit: 30, window: time.Minute},
	"DELETE /v1/chat/message":         {limit: 60, window: time.Minute},
	"POST /v1/keys/bundle":            {limit: 10, window: time.Minute},
	"GET /v1/keys/bundle/{userId}":    {limit: 30, window: time.Minute},
	"GET /v1/presence/{userId}":       {limit: 60, window: time.Minute},
	"POST /v1/presence/bulk":          {limit: 20, window: time.Minute},
	"POST /v1/user/contacts":          {limit: 30, window: time.Minute},
	"DELETE /v1/user/contacts":        {limit: 30, window: time.Minute},
	"GET /v1/user/contacts":           {limit: 30, window: time.Minute},
	"PUT /v1/user/contacts":           {limit: 30, window: time.Minute},
	"POST /v1/user/contacts/sync":     {limit: 10, window: time.Minute},
	"POST /v1/user/settings":          {limit: 10, window: time.Minute},
	"GET /v1/user/settings":           {limit: 30, window: time.Minute},
	"POST /v1/media/upload":           {limit: 20, window: time.Minute},
	"POST /v1/media/confirm":          {limit: 20, window: time.Minute},
	"GET /v1/media/download/{mediaId}": {limit: 60, window: time.Minute},
	"POST /v1/bot/register":            {limit: 5, window: time.Hour},
	"GET /v1/bot/{botId}":              {limit: 30, window: time.Minute},
	"GET /v1/bot/list":                 {limit: 20, window: time.Minute},
	"POST /v1/bot/revoke":              {limit: 10, window: time.Hour},
	"POST /v1/bot/send":                {limit: 60, window: time.Minute},
	"POST /v1/bot/conversation/start":  {limit: 20, window: time.Minute},
	"GET /v1/bot/getUpdates":           {limit: 30, window: time.Minute},
	"POST /v1/bot/setWebhook":          {limit: 5, window: time.Hour},
	"POST /v1/bot/sendMedia":           {limit: 30, window: time.Minute},
	"POST /v1/bot/confirmMedia":        {limit: 30, window: time.Minute},
	"POST /v1/bot/setMyCommands":       {limit: 10, window: time.Minute},
	"DELETE /v1/auth/session-cookie":    {limit: 10, window: time.Minute},
}

type bucket struct {
	mu   sync.Mutex
	hits []time.Time
}

type RateLimiter struct {
	mu      sync.RWMutex
	buckets map[string]*bucket
	done    chan struct{}
}

func NewRateLimiter() *RateLimiter {
	rl := &RateLimiter{
		buckets: make(map[string]*bucket),
		done:    make(chan struct{}),
	}
	go rl.cleanup()
	return rl
}

func (rl *RateLimiter) Stop() {
	close(rl.done)
}

func (rl *RateLimiter) cleanup() {
	ticker := time.NewTicker(5 * time.Minute)
	defer ticker.Stop()
	for {
		select {
		case <-rl.done:
			return
		case now := <-ticker.C:
			rl.mu.Lock()
			for key, b := range rl.buckets {
				b.mu.Lock()
				if len(b.hits) == 0 || now.Sub(b.hits[len(b.hits)-1]) > time.Hour {
					delete(rl.buckets, key)
				}
				b.mu.Unlock()
			}
			rl.mu.Unlock()
		}
	}
}

func (rl *RateLimiter) allow(key string, rule rateRule) bool {
	rl.mu.RLock()
	b, ok := rl.buckets[key]
	rl.mu.RUnlock()

	if !ok {
		rl.mu.Lock()
		b, ok = rl.buckets[key]
		if !ok {
			b = &bucket{}
			rl.buckets[key] = b
		}
		rl.mu.Unlock()
	}

	now := time.Now()
	cutoff := now.Add(-rule.window)

	b.mu.Lock()
	defer b.mu.Unlock()

	valid := 0
	for _, t := range b.hits {
		if t.After(cutoff) {
			b.hits[valid] = t
			valid++
		}
	}
	b.hits = b.hits[:valid]

	if len(b.hits) >= rule.limit {
		return false
	}
	b.hits = append(b.hits, now)
	return true
}

func clientIP(r *http.Request) string {
	if xff := r.Header.Get("X-Forwarded-For"); xff != "" {
		parts := strings.SplitN(xff, ",", 2)
		ip := strings.TrimSpace(parts[0])
		if ip != "" {
			return ip
		}
	}
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return host
}

func (rl *RateLimiter) Middleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		rule, ok := endpointRules[r.Pattern]
		if !ok {
			next.ServeHTTP(w, r)
			return
		}

		key := clientIP(r) + "|" + r.Pattern
		if !rl.allow(key, rule) {
			w.Header().Set("Retry-After", "10")
			writeJSON(w, http.StatusTooManyRequests, map[string]string{
				"error": "rate limit exceeded",
			})
			return
		}
		next.ServeHTTP(w, r)
	})
}
