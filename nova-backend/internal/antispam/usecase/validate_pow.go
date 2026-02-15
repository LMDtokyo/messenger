package usecase

import (
	"errors"

	"github.com/novamsg/backend/internal/antispam/domain"
	"github.com/novamsg/backend/pkg/crypto"
)

var (
	ErrMissingNonce = errors.New("nonce is required")
	ErrZeroDifficulty = errors.New("difficulty must be greater than zero")
)

type ValidatePoW struct{}

func NewValidatePoW() *ValidatePoW {
	return &ValidatePoW{}
}

type ValidatePoWInput struct {
	Nonce      []byte
	Counter    uint64
	Difficulty uint32
}

func (uc *ValidatePoW) Execute(in ValidatePoWInput) error {
	if len(in.Nonce) == 0 {
		return ErrMissingNonce
	}
	if in.Difficulty == 0 {
		return ErrZeroDifficulty
	}

	if err := crypto.ValidateProofOfWork(in.Nonce, in.Counter, in.Difficulty); err != nil {
		return domain.ErrInvalidPoW
	}

	return nil
}
