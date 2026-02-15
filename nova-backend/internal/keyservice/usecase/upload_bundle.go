package usecase

import (
	"context"
	"errors"

	"github.com/novamsg/backend/internal/keyservice/domain"
	"github.com/novamsg/backend/pkg/crypto"
)

var (
	ErrEmptyFingerprint = errors.New("user_fingerprint is required")
	ErrEmptyIdentityKey = errors.New("identity_key is required")
	ErrEmptySignedKey   = errors.New("signed_pre_key is required")
)

type UploadBundle struct {
	bundles domain.KeyBundleRepository
}

func NewUploadBundle(bundles domain.KeyBundleRepository) *UploadBundle {
	return &UploadBundle{bundles: bundles}
}

type UploadBundleInput struct {
	UserFingerprint string
	IdentityKey     []byte
	SignedPreKey    domain.SignedPreKey
	OneTimePreKeys [][]byte
}

func (uc *UploadBundle) Execute(ctx context.Context, in UploadBundleInput) error {
	if in.UserFingerprint == "" {
		return ErrEmptyFingerprint
	}
	if err := crypto.ValidatePublicKey(in.IdentityKey); err != nil {
		return err
	}
	if len(in.SignedPreKey.Key) == 0 {
		return ErrEmptySignedKey
	}
	if err := crypto.VerifySignature(in.IdentityKey, in.SignedPreKey.Key, in.SignedPreKey.Signature); err != nil {
		return err
	}

	bundle := &domain.KeyBundle{
		UserFingerprint: in.UserFingerprint,
		IdentityKey:     in.IdentityKey,
		SignedPreKey:     in.SignedPreKey,
		OneTimePreKeys:  in.OneTimePreKeys,
	}
	return uc.bundles.Store(ctx, bundle)
}
