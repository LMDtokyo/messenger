package domain

import (
	"crypto/sha256"
	"encoding/hex"
)

const (
	NovaFatherBotID       = "novafather"
	NovaFatherDisplayName = "NovaFather"
	NovaFatherDescription = "Root system bot for managing the Nova bot ecosystem"
)

var NovaFatherFingerprint = func() string {
	h := sha256.Sum256([]byte("NovaFather"))
	return hex.EncodeToString(h[:16])
}()

func IsNovaFather(botID string) bool {
	return botID == NovaFatherBotID
}
