package handler

import (
	"context"
	"errors"

	keypb "github.com/novamsg/backend/api/proto/keys"
	"github.com/novamsg/backend/internal/keyservice/domain"
	"github.com/novamsg/backend/internal/keyservice/usecase"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"
)

func mapKeyError(err error) error {
	switch {
	case errors.Is(err, usecase.ErrEmptyFingerprint),
		errors.Is(err, usecase.ErrEmptyIdentityKey),
		errors.Is(err, usecase.ErrEmptySignedKey),
		errors.Is(err, usecase.ErrInvalidBotID),
		errors.Is(err, usecase.ErrInvalidPublicKey):
		return status.Error(codes.InvalidArgument, err.Error())
	case errors.Is(err, usecase.ErrBundleNotFound):
		return status.Error(codes.NotFound, "key bundle not found")
	default:
		return status.Error(codes.Internal, "internal error")
	}
}

type KeyServer struct {
	keypb.UnimplementedKeyServiceServer
	upload         *usecase.UploadBundle
	get            *usecase.GetBundle
	bundles        domain.KeyBundleRepository
	registerBotKey *usecase.RegisterBotKey
}

func NewKeyServer(
	upload *usecase.UploadBundle,
	get *usecase.GetBundle,
	bundles domain.KeyBundleRepository,
	registerBotKey *usecase.RegisterBotKey,
) *KeyServer {
	return &KeyServer{
		upload:         upload,
		get:            get,
		bundles:        bundles,
		registerBotKey: registerBotKey,
	}
}

func (s *KeyServer) UploadBundle(ctx context.Context, req *keypb.UploadBundleRequest) (*keypb.UploadBundleResponse, error) {
	if req.Bundle == nil {
		return nil, status.Error(codes.InvalidArgument, "bundle is required")
	}

	var spk domain.SignedPreKey
	if req.Bundle.SignedPreKey != nil {
		spk = domain.SignedPreKey{
			Key:       req.Bundle.SignedPreKey.Key,
			Signature: req.Bundle.SignedPreKey.Signature,
			KeyID:     req.Bundle.SignedPreKey.KeyId,
		}
	}

	err := s.upload.Execute(ctx, usecase.UploadBundleInput{
		UserFingerprint: req.UserFingerprint,
		IdentityKey:     req.Bundle.IdentityKey,
		SignedPreKey:    spk,
		OneTimePreKeys: req.Bundle.OneTimePreKeys,
	})
	if err != nil {
		return nil, mapKeyError(err)
	}

	return &keypb.UploadBundleResponse{}, nil
}

func (s *KeyServer) GetBundle(ctx context.Context, req *keypb.GetBundleRequest) (*keypb.GetBundleResponse, error) {
	out, err := s.get.Execute(ctx, usecase.GetBundleInput{
		UserFingerprint: req.UserFingerprint,
	})
	if err != nil {
		return nil, mapKeyError(err)
	}

	return &keypb.GetBundleResponse{
		IdentityKey: out.IdentityKey,
		SignedPreKey: &keypb.SignedPreKey{
			Key:       out.SignedPreKey.Key,
			Signature: out.SignedPreKey.Signature,
			KeyId:     out.SignedPreKey.KeyID,
		},
		OneTimePreKey:    out.OneTimePreKey,
		RemainingPreKeys: int32(out.RemainingPreKeys),
	}, nil
}

func (s *KeyServer) DeleteKeys(ctx context.Context, req *keypb.DeleteKeysRequest) (*keypb.DeleteKeysResponse, error) {
	if req.UserFingerprint == "" {
		return nil, status.Error(codes.InvalidArgument, "user_fingerprint is required")
	}

	if err := s.bundles.DeleteByUserID(ctx, req.UserFingerprint); err != nil {
		return nil, mapKeyError(err)
	}

	return &keypb.DeleteKeysResponse{}, nil
}

func (s *KeyServer) RegisterBotKey(ctx context.Context, req *keypb.RegisterBotKeyRequest) (*keypb.RegisterBotKeyResponse, error) {
	err := s.registerBotKey.Execute(ctx, usecase.RegisterBotKeyInput{
		BotID:     req.BotId,
		PublicKey: req.PublicKey,
	})
	if err != nil {
		return nil, mapKeyError(err)
	}
	return &keypb.RegisterBotKeyResponse{}, nil
}
