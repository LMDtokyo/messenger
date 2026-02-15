package timing

import (
	"context"
	"crypto/rand"
	"math/big"
	"time"
)

func ConstantTime(ctx context.Context, minMs, maxMs int64, fn func() error) error {
	start := time.Now()
	err := fn()
	elapsed := time.Since(start)

	target := randomDuration(minMs, maxMs)
	remaining := target - elapsed
	if remaining > 0 {
		select {
		case <-time.After(remaining):
		case <-ctx.Done():
			return ctx.Err()
		}
	}
	return err
}

func randomDuration(minMs, maxMs int64) time.Duration {
	spread := maxMs - minMs
	if spread <= 0 {
		return time.Duration(minMs) * time.Millisecond
	}
	n, err := rand.Int(rand.Reader, big.NewInt(spread))
	if err != nil {
		return time.Duration(maxMs) * time.Millisecond
	}
	return time.Duration(minMs+n.Int64()) * time.Millisecond
}
