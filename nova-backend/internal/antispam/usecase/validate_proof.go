package usecase

import (
	"context"
	"math/big"
	"time"

	"github.com/novamsg/backend/internal/antispam/domain"
	"github.com/novamsg/backend/pkg/zkp"
)

const nullifierTTL = 65 * time.Minute

type ValidateProof struct {
	verifier   *zkp.Verifier
	nullifiers domain.NullifierStore
}

func NewValidateProof(v *zkp.Verifier, ns domain.NullifierStore) *ValidateProof {
	return &ValidateProof{verifier: v, nullifiers: ns}
}

type ValidateProofInput struct {
	ProofData []byte
	Nullifier []byte
	EpochID   int64
}

func (uc *ValidateProof) Execute(ctx context.Context, in ValidateProofInput) error {
	if len(in.ProofData) == 0 {
		return domain.ErrMissingProofData
	}
	if len(in.Nullifier) == 0 {
		return domain.ErrMissingNullifier
	}

	if !domain.IsValidEpoch(in.EpochID) {
		return domain.ErrInvalidEpoch
	}

	nullifier := new(big.Int).SetBytes(in.Nullifier)
	epochID := big.NewInt(in.EpochID)

	if err := uc.verifier.Verify(in.ProofData, nullifier, epochID); err != nil {
		return domain.ErrInvalidProof
	}

	exists, err := uc.nullifiers.Exists(ctx, in.Nullifier)
	if err != nil {
		return err
	}
	if exists {
		return domain.ErrNullifierReused
	}

	if err := uc.nullifiers.Store(ctx, in.Nullifier, nullifierTTL); err != nil {
		return err
	}

	return nil
}
