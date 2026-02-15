package zkp

import (
	"bytes"
	"fmt"
	"math/big"
	"os"

	"github.com/consensys/gnark-crypto/ecc"
	"github.com/consensys/gnark/backend/groth16"
	"github.com/consensys/gnark/constraint"
	"github.com/consensys/gnark/frontend"
	"github.com/consensys/gnark/frontend/cs/r1cs"
)

type Verifier struct {
	ccs constraint.ConstraintSystem
	vk  groth16.VerifyingKey
}

func NewVerifier(vkPath string) (*Verifier, error) {
	circuit := &RateLimitCircuit{}
	ccs, err := frontend.Compile(ecc.BN254.ScalarField(), r1cs.NewBuilder, circuit)
	if err != nil {
		return nil, fmt.Errorf("compile circuit: %w", err)
	}

	vkData, err := os.ReadFile(vkPath)
	if err != nil {
		return nil, fmt.Errorf("read vk file: %w", err)
	}

	vk := groth16.NewVerifyingKey(ecc.BN254)
	if _, err := vk.ReadFrom(bytes.NewReader(vkData)); err != nil {
		return nil, fmt.Errorf("deserialize vk: %w", err)
	}

	return &Verifier{ccs: ccs, vk: vk}, nil
}

func (v *Verifier) Verify(proofBytes []byte, nullifier, epochID *big.Int) error {
	proof := groth16.NewProof(ecc.BN254)
	if _, err := proof.ReadFrom(bytes.NewReader(proofBytes)); err != nil {
		return fmt.Errorf("deserialize proof: %w", err)
	}

	assignment := &RateLimitCircuit{
		Nullifier: nullifier,
		EpochID:   epochID,
	}

	witness, err := frontend.NewWitness(assignment, ecc.BN254.ScalarField(), frontend.PublicOnly())
	if err != nil {
		return fmt.Errorf("create witness: %w", err)
	}

	if err := groth16.Verify(proof, v.vk, witness); err != nil {
		return fmt.Errorf("proof verification failed: %w", err)
	}

	return nil
}
