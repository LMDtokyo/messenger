package usecase

import (
	"context"
	"errors"
	"log/slog"

	"github.com/novamsg/backend/internal/keyservice/domain"
	"github.com/novamsg/backend/pkg/timing"
)

var ErrBundleNotFound = errors.New("key bundle not found")

const PreKeyExhaustionThreshold = 10

type GetBundle struct {
	bundles domain.KeyBundleRepository
}

func NewGetBundle(bundles domain.KeyBundleRepository) *GetBundle {
	return &GetBundle{bundles: bundles}
}

type GetBundleInput struct {
	UserFingerprint string
}

type GetBundleOutput struct {
	IdentityKey      []byte
	SignedPreKey      domain.SignedPreKey
	OneTimePreKey    []byte
	RemainingPreKeys int
}

func (uc *GetBundle) Execute(ctx context.Context, in GetBundleInput) (*GetBundleOutput, error) {
	if in.UserFingerprint == "" {
		return nil, ErrEmptyFingerprint
	}

	var out *GetBundleOutput
	err := timing.ConstantTime(ctx, 50, 100, func() error {
		bundle, err := uc.bundles.GetByFingerprint(ctx, in.UserFingerprint)
		if err != nil {
			return ErrBundleNotFound
		}

		otpKey, _ := uc.bundles.ConsumeOneTimePreKey(ctx, in.UserFingerprint)

		remaining, err := uc.bundles.CountUnusedPreKeys(ctx, in.UserFingerprint)
		if err != nil {
			remaining = -1
		}

		if remaining >= 0 && remaining < PreKeyExhaustionThreshold {
			slog.Warn("pre-key exhaustion alert",
				"fingerprint", in.UserFingerprint[:8],
				"remaining", remaining,
				"threshold", PreKeyExhaustionThreshold,
			)
		}

		out = &GetBundleOutput{
			IdentityKey:      bundle.IdentityKey,
			SignedPreKey:      bundle.SignedPreKey,
			OneTimePreKey:    otpKey,
			RemainingPreKeys: remaining,
		}
		return nil
	})
	return out, err
}
