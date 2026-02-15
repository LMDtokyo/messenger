package crypto

import (
	"crypto/ed25519"
	"crypto/sha256"
	"encoding/hex"
	"errors"
)

var (
	ErrInvalidKeyLength = errors.New("invalid public key length: expected 32 bytes")
	ErrSignatureInvalid = errors.New("ed25519 signature verification failed")
)

func ValidatePublicKey(key []byte) error {
	if len(key) != ed25519.PublicKeySize {
		return ErrInvalidKeyLength
	}
	return nil
}

func VerifySignature(publicKey, message, signature []byte) error {
	if err := ValidatePublicKey(publicKey); err != nil {
		return err
	}
	if len(signature) != ed25519.SignatureSize {
		return ErrSignatureInvalid
	}
	if !ed25519.Verify(publicKey, message, signature) {
		return ErrSignatureInvalid
	}
	return nil
}

func Fingerprint(publicKey []byte) string {
	hash := sha256.Sum256(publicKey)
	return hex.EncodeToString(hash[:])
}
