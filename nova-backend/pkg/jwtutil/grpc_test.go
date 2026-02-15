package jwtutil

import (
	"context"
	"crypto/ed25519"
	"crypto/rand"
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"
	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/metadata"
	"google.golang.org/grpc/status"
)

func newTestValidator(t *testing.T) (*JWTValidator, ed25519.PrivateKey) {
	t.Helper()
	pub, priv, err := ed25519.GenerateKey(rand.Reader)
	if err != nil {
		t.Fatal(err)
	}
	return &JWTValidator{publicKey: pub}, priv
}

func issueTestToken(priv ed25519.PrivateKey, sub, dev string) string {
	claims := jwt.MapClaims{
		"sub": sub,
		"dev": dev,
		"iat": time.Now().Unix(),
		"exp": time.Now().Add(time.Hour).Unix(),
	}
	token := jwt.NewWithClaims(jwt.SigningMethodEdDSA, claims)
	signed, _ := token.SignedString(priv)
	return signed
}

func ctxWithToken(token string) context.Context {
	md := metadata.Pairs("authorization", "Bearer "+token)
	return metadata.NewIncomingContext(context.Background(), md)
}

func assertCode(t *testing.T, err error, want codes.Code) {
	t.Helper()
	if err == nil {
		t.Fatal("expected error, got nil")
	}
	st, ok := status.FromError(err)
	if !ok {
		t.Fatalf("not a gRPC status error: %v", err)
	}
	if st.Code() != want {
		t.Fatalf("code = %v, want %v", st.Code(), want)
	}
}

func TestAuthenticate_ValidSession(t *testing.T) {
	v, priv := newTestValidator(t)
	token := issueTestToken(priv, "user-1", "dev-1")
	ctx := ctxWithToken(token)

	checker := func(_ context.Context, userID, deviceID string) (bool, error) {
		return userID == "user-1" && deviceID == "dev-1", nil
	}

	uid, did, err := Authenticate(ctx, v, checker)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if uid != "user-1" || did != "dev-1" {
		t.Fatalf("got uid=%q did=%q, want user-1/dev-1", uid, did)
	}
}

func TestAuthenticate_ReplayAttack_DeviceMismatch(t *testing.T) {
	v, priv := newTestValidator(t)
	token := issueTestToken(priv, "user-1", "dev-1")
	ctx := ctxWithToken(token)

	checker := func(_ context.Context, _, deviceID string) (bool, error) {
		return deviceID == "dev-2", nil
	}

	_, _, err := Authenticate(ctx, v, checker)
	assertCode(t, err, codes.Unauthenticated)
}

func TestAuthenticate_NilChecker_SkipsValidation(t *testing.T) {
	v, priv := newTestValidator(t)
	token := issueTestToken(priv, "user-1", "dev-1")
	ctx := ctxWithToken(token)

	uid, did, err := Authenticate(ctx, v, nil)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if uid != "user-1" || did != "dev-1" {
		t.Fatalf("got uid=%q did=%q, want user-1/dev-1", uid, did)
	}
}

func TestAuthenticate_RevokedSession(t *testing.T) {
	v, priv := newTestValidator(t)
	token := issueTestToken(priv, "user-1", "dev-1")
	ctx := ctxWithToken(token)

	checker := func(_ context.Context, _, _ string) (bool, error) {
		return false, nil
	}

	_, _, err := Authenticate(ctx, v, checker)
	assertCode(t, err, codes.Unauthenticated)
}

func TestAuthenticate_TamperedDeviceID(t *testing.T) {
	v, priv := newTestValidator(t)
	token := issueTestToken(priv, "user-1", "dev-stolen")
	ctx := ctxWithToken(token)

	knownDevices := map[string]bool{"dev-1": true}
	checker := func(_ context.Context, _ string, deviceID string) (bool, error) {
		return knownDevices[deviceID], nil
	}

	_, _, err := Authenticate(ctx, v, checker)
	assertCode(t, err, codes.Unauthenticated)
}

func TestAuthenticate_EmptyDeviceID(t *testing.T) {
	v, priv := newTestValidator(t)
	token := issueTestToken(priv, "user-1", "")
	ctx := ctxWithToken(token)

	_, _, err := Authenticate(ctx, v, nil)
	assertCode(t, err, codes.Unauthenticated)
}

func TestAuthenticate_MissingMetadata(t *testing.T) {
	v, _ := newTestValidator(t)
	_, _, err := Authenticate(context.Background(), v, nil)
	assertCode(t, err, codes.Unauthenticated)
}
