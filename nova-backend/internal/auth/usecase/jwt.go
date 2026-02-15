package usecase

import (
	"crypto/ed25519"
	"crypto/rand"
	"encoding/hex"
	"errors"
	"os"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

var ErrInvalidToken = errors.New("invalid or expired token")

type JWTIssuer struct {
	privateKey ed25519.PrivateKey
	publicKey  ed25519.PublicKey
}

func NewJWTIssuer() (*JWTIssuer, error) {
	privPEM, err := os.ReadFile(os.Getenv("JWT_PRIVATE_KEY_PATH"))
	if err != nil {
		return nil, err
	}
	priv, err := jwt.ParseEdPrivateKeyFromPEM(privPEM)
	if err != nil {
		return nil, err
	}
	key := priv.(ed25519.PrivateKey)
	return &JWTIssuer{
		privateKey: key,
		publicKey:  key.Public().(ed25519.PublicKey),
	}, nil
}

type TokenPairOutput struct {
	AccessToken  string
	RefreshToken string
	ExpiresAt    int64
}

func (j *JWTIssuer) Issue(userID, deviceID string) (*TokenPairOutput, error) {
	now := time.Now()
	exp := now.Add(24 * time.Hour)

	claims := jwt.MapClaims{
		"sub": userID,
		"dev": deviceID,
		"iat": now.Unix(),
		"exp": exp.Unix(),
	}
	token := jwt.NewWithClaims(jwt.SigningMethodEdDSA, claims)
	accessToken, err := token.SignedString(j.privateKey)
	if err != nil {
		return nil, err
	}

	refresh, err := generateRefreshToken()
	if err != nil {
		return nil, err
	}

	return &TokenPairOutput{
		AccessToken:  accessToken,
		RefreshToken: refresh,
		ExpiresAt:    exp.Unix(),
	}, nil
}

func (j *JWTIssuer) Validate(tokenStr string) (jwt.MapClaims, error) {
	token, err := jwt.Parse(tokenStr, func(t *jwt.Token) (any, error) {
		if _, ok := t.Method.(*jwt.SigningMethodEd25519); !ok {
			return nil, ErrInvalidToken
		}
		return j.publicKey, nil
	})
	if err != nil || !token.Valid {
		return nil, ErrInvalidToken
	}
	claims, ok := token.Claims.(jwt.MapClaims)
	if !ok {
		return nil, ErrInvalidToken
	}
	return claims, nil
}

func generateRefreshToken() (string, error) {
	b := make([]byte, 32)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return hex.EncodeToString(b), nil
}
