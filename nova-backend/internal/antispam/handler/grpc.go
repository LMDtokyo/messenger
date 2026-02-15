package handler

import (
	"context"

	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"

	pb "github.com/novamsg/backend/api/proto/antispam"
	"github.com/novamsg/backend/internal/antispam/domain"
	"github.com/novamsg/backend/internal/antispam/usecase"
)

type AntiSpamGRPCHandler struct {
	pb.UnimplementedAntiSpamServiceServer
	validateProof *usecase.ValidateProof
	validatePoW   *usecase.ValidatePoW
}

func NewAntiSpamGRPCHandler(
	vp *usecase.ValidateProof,
	vpow *usecase.ValidatePoW,
) *AntiSpamGRPCHandler {
	return &AntiSpamGRPCHandler{
		validateProof: vp,
		validatePoW:   vpow,
	}
}

func (h *AntiSpamGRPCHandler) ValidateProof(ctx context.Context, req *pb.ValidateProofRequest) (*pb.ValidateProofResponse, error) {
	if req.Proof == nil {
		return nil, status.Error(codes.InvalidArgument, "proof is required")
	}

	err := h.validateProof.Execute(ctx, usecase.ValidateProofInput{
		ProofData: req.Proof.ProofData,
		Nullifier: req.Proof.Nullifier,
		EpochID:   req.Proof.EpochId,
	})
	if err != nil {
		return makeProofResponse(false, err.Error()), mapError(err)
	}

	return makeProofResponse(true, ""), nil
}

func (h *AntiSpamGRPCHandler) ValidatePoW(ctx context.Context, req *pb.ValidatePoWRequest) (*pb.ValidatePoWResponse, error) {
	if req.Challenge == nil {
		return nil, status.Error(codes.InvalidArgument, "challenge is required")
	}

	err := h.validatePoW.Execute(usecase.ValidatePoWInput{
		Nonce:      req.Challenge.Nonce,
		Counter:    req.Challenge.Counter,
		Difficulty: req.Challenge.Difficulty,
	})
	if err != nil {
		return makePowResponse(false, err.Error()), mapError(err)
	}

	return makePowResponse(true, ""), nil
}

func makeProofResponse(allowed bool, reason string) *pb.ValidateProofResponse {
	return &pb.ValidateProofResponse{
		Verdict: &pb.Verdict{Allowed: allowed, Reason: reason},
	}
}

func makePowResponse(allowed bool, reason string) *pb.ValidatePoWResponse {
	return &pb.ValidatePoWResponse{
		Verdict: &pb.Verdict{Allowed: allowed, Reason: reason},
	}
}

func mapError(err error) error {
	switch err {
	case domain.ErrMissingProofData, domain.ErrMissingNullifier,
		domain.ErrInvalidEpoch, usecase.ErrMissingNonce, usecase.ErrZeroDifficulty:
		return status.Error(codes.InvalidArgument, err.Error())
	case domain.ErrInvalidProof, domain.ErrInvalidPoW:
		return status.Error(codes.PermissionDenied, err.Error())
	case domain.ErrNullifierReused:
		return status.Error(codes.AlreadyExists, err.Error())
	default:
		return status.Error(codes.Internal, "internal error")
	}
}
