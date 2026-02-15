package domain

import (
	"errors"
	"time"
)

var (
	ErrInvalidProof     = errors.New("invalid zk proof")
	ErrNullifierReused  = errors.New("nullifier already used in this epoch")
	ErrInvalidEpoch     = errors.New("epoch id is not current or adjacent")
	ErrInvalidPoW       = errors.New("proof of work validation failed")
	ErrMissingProofData = errors.New("proof data is required")
	ErrMissingNullifier = errors.New("nullifier is required")
)

const EpochDuration = time.Hour

func CurrentEpochID() int64 {
	return time.Now().Unix() / int64(EpochDuration.Seconds())
}

func IsValidEpoch(epochID int64) bool {
	current := CurrentEpochID()
	return epochID >= current-1 && epochID <= current+1
}
