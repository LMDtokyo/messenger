package handler

import (
	"context"
	"strings"

	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/metadata"
	"google.golang.org/grpc/status"

	pb "github.com/novamsg/backend/api/proto/auth"
	"github.com/novamsg/backend/internal/auth/usecase"
)

type AuthGRPCHandler struct {
	pb.UnimplementedAuthServiceServer
	registerDevice  *usecase.RegisterDevice
	getChallenge    *usecase.GetChallenge
	verifySignature *usecase.VerifySignature
	refreshToken    *usecase.RefreshToken
	listSessions    *usecase.ListSessions
	revokeDevice    *usecase.RevokeDevice
	jwt             *usecase.JWTIssuer
}

func NewAuthGRPCHandler(
	rd *usecase.RegisterDevice,
	gc *usecase.GetChallenge,
	vs *usecase.VerifySignature,
	rt *usecase.RefreshToken,
	ls *usecase.ListSessions,
	rv *usecase.RevokeDevice,
	jwt *usecase.JWTIssuer,
) *AuthGRPCHandler {
	return &AuthGRPCHandler{
		registerDevice:  rd,
		getChallenge:    gc,
		verifySignature: vs,
		refreshToken:    rt,
		listSessions:    ls,
		revokeDevice:    rv,
		jwt:             jwt,
	}
}

func (h *AuthGRPCHandler) RegisterDevice(ctx context.Context, req *pb.RegisterDeviceRequest) (*pb.RegisterDeviceResponse, error) {
	if req.KeyBundle == nil || req.ProofOfWork == nil || req.Device == nil {
		return nil, status.Error(codes.InvalidArgument, "key_bundle, proof_of_work and device are required")
	}

	spk := req.KeyBundle.SignedPreKey
	if spk == nil {
		return nil, status.Error(codes.InvalidArgument, "signed_pre_key is required")
	}

	var otpks [][]byte
	for _, k := range req.KeyBundle.OneTimePreKeys {
		otpks = append(otpks, k)
	}

	out, err := h.registerDevice.Execute(ctx, usecase.RegisterDeviceInput{
		IdentityKey:     req.KeyBundle.IdentityKey,
		SignedPreKey:     spk.Key,
		PreKeySignature: spk.Signature,
		PreKeyID:        spk.KeyId,
		OneTimePreKeys:  otpks,
		PoWNonce:        req.ProofOfWork.Nonce,
		PoWCounter:      req.ProofOfWork.Counter,
		PoWDifficulty:   req.ProofOfWork.Difficulty,
		DeviceID:        req.Device.DeviceId,
		DeviceName:      req.Device.DeviceName,
	})
	if err != nil {
		return nil, mapError(err)
	}

	return &pb.RegisterDeviceResponse{
		Tokens: toProtoTokens(&out.Tokens),
		UserId: out.UserID,
	}, nil
}

func (h *AuthGRPCHandler) GetChallenge(ctx context.Context, req *pb.GetChallengeRequest) (*pb.GetChallengeResponse, error) {
	if len(req.IdentityKey) == 0 {
		return nil, status.Error(codes.InvalidArgument, "identity_key is required")
	}

	out, err := h.getChallenge.Execute(ctx, usecase.GetChallengeInput{
		IdentityKey: req.IdentityKey,
	})
	if err != nil {
		return nil, mapError(err)
	}

	return &pb.GetChallengeResponse{
		Nonce:     out.Nonce,
		ExpiresAt: out.ExpiresAt.Unix(),
	}, nil
}

func (h *AuthGRPCHandler) VerifySignature(ctx context.Context, req *pb.VerifySignatureRequest) (*pb.VerifySignatureResponse, error) {
	if len(req.IdentityKey) == 0 || len(req.Nonce) == 0 || len(req.Signature) == 0 {
		return nil, status.Error(codes.InvalidArgument, "identity_key, nonce and signature are required")
	}

	deviceID, deviceName := "", ""
	if req.Device != nil {
		deviceID = req.Device.DeviceId
		deviceName = req.Device.DeviceName
	}

	out, err := h.verifySignature.Execute(ctx, usecase.VerifySignatureInput{
		IdentityKey: req.IdentityKey,
		Nonce:       req.Nonce,
		Signature:   req.Signature,
		DeviceID:    deviceID,
		DeviceName:  deviceName,
	})
	if err != nil {
		return nil, mapError(err)
	}

	return &pb.VerifySignatureResponse{
		Tokens: toProtoTokens(&out.Tokens),
		UserId: out.UserID,
	}, nil
}

func (h *AuthGRPCHandler) RefreshToken(ctx context.Context, req *pb.RefreshTokenRequest) (*pb.RefreshTokenResponse, error) {
	if req.RefreshToken == "" {
		return nil, status.Error(codes.InvalidArgument, "refresh_token is required")
	}

	tokens, err := h.refreshToken.Execute(ctx, usecase.RefreshTokenInput{
		RefreshToken: req.RefreshToken,
	})
	if err != nil {
		return nil, mapError(err)
	}

	return &pb.RefreshTokenResponse{
		Tokens: toProtoTokens(tokens),
	}, nil
}

func (h *AuthGRPCHandler) ListSessions(ctx context.Context, req *pb.ListSessionsRequest) (*pb.ListSessionsResponse, error) {
	userID, deviceID, err := h.authenticate(ctx)
	if err != nil {
		return nil, err
	}

	sessions, err := h.listSessions.Execute(ctx, userID)
	if err != nil {
		return nil, status.Error(codes.Internal, "internal error")
	}

	entries := make([]*pb.SessionEntry, len(sessions))
	for i, s := range sessions {
		entries[i] = &pb.SessionEntry{
			DeviceId:    s.DeviceID,
			DeviceName:  s.DeviceName,
			ConnectedAt: s.ConnectedAt,
			Current:     s.DeviceID == deviceID,
		}
	}

	return &pb.ListSessionsResponse{Sessions: entries}, nil
}

func (h *AuthGRPCHandler) RevokeDevice(ctx context.Context, req *pb.RevokeDeviceRequest) (*pb.RevokeDeviceResponse, error) {
	userID, _, err := h.authenticate(ctx)
	if err != nil {
		return nil, err
	}

	if req.DeviceId == "" {
		return nil, status.Error(codes.InvalidArgument, "device_id is required")
	}

	if err := h.revokeDevice.Execute(ctx, usecase.RevokeDeviceInput{
		UserID:   userID,
		DeviceID: req.DeviceId,
	}); err != nil {
		return nil, status.Error(codes.Internal, "internal error")
	}

	return &pb.RevokeDeviceResponse{}, nil
}

func (h *AuthGRPCHandler) authenticate(ctx context.Context) (userID, deviceID string, err error) {
	md, ok := metadata.FromIncomingContext(ctx)
	if !ok {
		return "", "", status.Error(codes.Unauthenticated, "missing metadata")
	}

	vals := md.Get("authorization")
	if len(vals) == 0 {
		return "", "", status.Error(codes.Unauthenticated, "missing authorization")
	}

	token := strings.TrimPrefix(vals[0], "Bearer ")
	claims, err := h.jwt.Validate(token)
	if err != nil {
		return "", "", status.Error(codes.Unauthenticated, "invalid token")
	}

	sub, _ := claims.GetSubject()
	dev, _ := claims["dev"].(string)
	if sub == "" {
		return "", "", status.Error(codes.Unauthenticated, "invalid token claims")
	}

	return sub, dev, nil
}

func toProtoTokens(t *usecase.TokenPairOutput) *pb.TokenPair {
	return &pb.TokenPair{
		AccessToken:  t.AccessToken,
		RefreshToken: t.RefreshToken,
		ExpiresAt:    t.ExpiresAt,
	}
}

func mapError(err error) error {
	switch err {
	case usecase.ErrUserAlreadyExists:
		return status.Error(codes.AlreadyExists, err.Error())
	case usecase.ErrUserNotFound, usecase.ErrChallengeNotFound, usecase.ErrRefreshTokenNotFound:
		return status.Error(codes.NotFound, err.Error())
	case usecase.ErrChallengeMismatch, usecase.ErrChallengeExpired, usecase.ErrInvalidToken:
		return status.Error(codes.Unauthenticated, err.Error())
	default:
		return status.Error(codes.Internal, "internal error")
	}
}
