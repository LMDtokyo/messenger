package validate

import (
	"encoding/hex"
	"errors"
	"fmt"
	"strings"
)

var (
	ErrFieldEmpty     = errors.New("field must not be empty")
	ErrFieldTooLong   = errors.New("field exceeds max length")
	ErrFieldTooShort  = errors.New("field below min length")
	ErrInvalidHex     = errors.New("field must be valid hex")
	ErrInvalidBytes   = errors.New("bytes field has invalid length")
	ErrOutOfRange     = errors.New("numeric field out of range")
)

func Fingerprint(field, value string) error {
	if len(value) != 64 {
		return fmt.Errorf("%s: must be exactly 64 hex chars, got %d", field, len(value))
	}
	if _, err := hex.DecodeString(value); err != nil {
		return fmt.Errorf("%s: %w", field, ErrInvalidHex)
	}
	return nil
}

func BytesLen(field string, data []byte, exact int) error {
	if len(data) != exact {
		return fmt.Errorf("%s: must be %d bytes, got %d", field, exact, len(data))
	}
	return nil
}

func BytesRange(field string, data []byte, min, max int) error {
	if len(data) < min || len(data) > max {
		return fmt.Errorf("%s: must be %d-%d bytes, got %d", field, min, max, len(data))
	}
	return nil
}

func StringLen(field, value string, min, max int) error {
	n := len(strings.TrimSpace(value))
	if n < min {
		return fmt.Errorf("%s: %w (min %d)", field, ErrFieldTooShort, min)
	}
	if n > max {
		return fmt.Errorf("%s: %w (max %d)", field, ErrFieldTooLong, max)
	}
	return nil
}

func Required(field, value string) error {
	if strings.TrimSpace(value) == "" {
		return fmt.Errorf("%s: %w", field, ErrFieldEmpty)
	}
	return nil
}

func IntRange(field string, value, min, max int) error {
	if value < min || value > max {
		return fmt.Errorf("%s: %w (%d not in [%d, %d])", field, ErrOutOfRange, value, min, max)
	}
	return nil
}

func ChatID(field, value string) error {
	if len(value) < 32 || len(value) > 64 {
		return fmt.Errorf("%s: invalid chat_id length %d", field, len(value))
	}
	return nil
}

func IdentityKey(field string, data []byte) error {
	return BytesLen(field, data, 32)
}

func Signature(field string, data []byte) error {
	return BytesLen(field, data, 64)
}
