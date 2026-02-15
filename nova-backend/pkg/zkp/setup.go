package zkp

import (
	"bytes"
	"fmt"
	"os"

	"github.com/consensys/gnark-crypto/ecc"
	"github.com/consensys/gnark/backend/groth16"
	"github.com/consensys/gnark/frontend"
	"github.com/consensys/gnark/frontend/cs/r1cs"
)

func RunTrustedSetup(pkPath, vkPath string) error {
	circuit := &RateLimitCircuit{}
	ccs, err := frontend.Compile(ecc.BN254.ScalarField(), r1cs.NewBuilder, circuit)
	if err != nil {
		return fmt.Errorf("compile: %w", err)
	}

	pk, vk, err := groth16.Setup(ccs)
	if err != nil {
		return fmt.Errorf("setup: %w", err)
	}

	var pkBuf bytes.Buffer
	if _, err := pk.WriteTo(&pkBuf); err != nil {
		return fmt.Errorf("serialize pk: %w", err)
	}
	if err := os.WriteFile(pkPath, pkBuf.Bytes(), 0600); err != nil {
		return fmt.Errorf("write pk: %w", err)
	}

	var vkBuf bytes.Buffer
	if _, err := vk.WriteTo(&vkBuf); err != nil {
		return fmt.Errorf("serialize vk: %w", err)
	}
	if err := os.WriteFile(vkPath, vkBuf.Bytes(), 0600); err != nil {
		return fmt.Errorf("write vk: %w", err)
	}

	return nil
}
