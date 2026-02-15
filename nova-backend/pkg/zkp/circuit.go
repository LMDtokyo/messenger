package zkp

import (
	"github.com/consensys/gnark/frontend"
	"github.com/consensys/gnark/std/hash/mimc"
)

type RateLimitCircuit struct {
	Nullifier      frontend.Variable `gnark:",public"`
	EpochID        frontend.Variable `gnark:",public"`
	IdentitySecret frontend.Variable
	Counter        frontend.Variable
	RateLimit      frontend.Variable
}

func (c *RateLimitCircuit) Define(api frontend.API) error {
	api.AssertIsLessOrEqual(c.Counter, c.RateLimit)

	h, err := mimc.NewMiMC(api)
	if err != nil {
		return err
	}
	h.Write(c.IdentitySecret)
	h.Write(c.EpochID)
	computed := h.Sum()

	api.AssertIsEqual(c.Nullifier, computed)

	return nil
}
