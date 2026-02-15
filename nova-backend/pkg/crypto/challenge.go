package crypto

import (
	"crypto/rand"
	"crypto/sha256"
	"encoding/binary"
	"errors"
	"math/bits"
)

const NonceSize = 32

var ErrInvalidProofOfWork = errors.New("proof of work does not meet difficulty target")

func GenerateNonce() ([]byte, error) {
	nonce := make([]byte, NonceSize)
	_, err := rand.Read(nonce)
	if err != nil {
		return nil, err
	}
	return nonce, nil
}

func ValidateProofOfWork(nonce []byte, counter uint64, difficulty uint32) error {
	buf := make([]byte, len(nonce)+8)
	copy(buf, nonce)
	binary.BigEndian.PutUint64(buf[len(nonce):], counter)

	hash := sha256.Sum256(buf)
	leadingZeros := countLeadingZeroBits(hash[:])

	if leadingZeros < int(difficulty) {
		return ErrInvalidProofOfWork
	}
	return nil
}

func countLeadingZeroBits(data []byte) int {
	total := 0
	for _, b := range data {
		lz := bits.LeadingZeros8(b)
		total += lz
		if lz < 8 {
			break
		}
	}
	return total
}
