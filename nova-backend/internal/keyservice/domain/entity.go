package domain

type KeyBundle struct {
	UserFingerprint string
	IdentityKey     []byte
	SignedPreKey    SignedPreKey
	OneTimePreKeys  [][]byte
}

type SignedPreKey struct {
	Key       []byte
	Signature []byte
	KeyID     uint64
}
