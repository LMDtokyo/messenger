package main

import (
	"context"
	"crypto/ed25519"
	"crypto/rand"
	"crypto/sha256"
	"encoding/binary"
	"encoding/hex"
	"fmt"
	"math/bits"
	"os"
	"time"

	pb "github.com/novamsg/backend/api/proto/auth"
	"google.golang.org/grpc"
	"google.golang.org/grpc/credentials/insecure"
)

func main() {
	addr := "localhost:9090"
	if len(os.Args) > 1 {
		addr = os.Args[1]
	}

	conn, err := grpc.NewClient(addr, grpc.WithTransportCredentials(insecure.NewCredentials()))
	if err != nil {
		fatal("dial: %v", err)
	}
	defer conn.Close()

	client := pb.NewAuthServiceClient(conn)
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	pub, priv, err := ed25519.GenerateKey(rand.Reader)
	if err != nil {
		fatal("keygen: %v", err)
	}
	fp := fingerprint(pub)
	fmt.Printf("[1/5] Generated Ed25519 keypair\n      fingerprint: %s\n", fp)

	signedPreKey := make([]byte, 32)
	rand.Read(signedPreKey)
	preKeySig := ed25519.Sign(priv, signedPreKey)

	powNonce := make([]byte, 32)
	rand.Read(powNonce)
	difficulty := uint32(20)
	counter := solvePoW(powNonce, difficulty)
	fmt.Printf("[2/5] Proof-of-Work solved (difficulty=%d, counter=%d)\n", difficulty, counter)

	regResp, err := client.RegisterDevice(ctx, &pb.RegisterDeviceRequest{
		KeyBundle: &pb.PublicKeyBundle{
			IdentityKey: pub,
			SignedPreKey: &pb.SignedPreKey{
				Key:       signedPreKey,
				Signature: preKeySig,
				KeyId:     1,
			},
		},
		ProofOfWork: &pb.ProofOfWork{
			Algorithm:  "sha256",
			Nonce:      powNonce,
			Counter:    counter,
			Difficulty: difficulty,
		},
		Device: &pb.DeviceInfo{
			DeviceId:     "e2e-test-device",
			DeviceName:   "E2E Test",
			RegisteredAt: time.Now().Unix(),
		},
	})
	if err != nil {
		fatal("RegisterDevice: %v", err)
	}
	fmt.Printf("[3/5] RegisterDevice OK\n      user_id: %s\n      access_token: %s...\n",
		regResp.UserId, regResp.Tokens.AccessToken[:40])

	chalResp, err := client.GetChallenge(ctx, &pb.GetChallengeRequest{
		IdentityKey: pub,
	})
	if err != nil {
		fatal("GetChallenge: %v", err)
	}
	fmt.Printf("[4/5] GetChallenge OK\n      nonce: %x\n      expires: %d\n",
		chalResp.Nonce[:8], chalResp.ExpiresAt)

	sig := ed25519.Sign(priv, chalResp.Nonce)
	verResp, err := client.VerifySignature(ctx, &pb.VerifySignatureRequest{
		IdentityKey: pub,
		Nonce:       chalResp.Nonce,
		Signature:   sig,
		Device: &pb.DeviceInfo{
			DeviceId:     "e2e-test-device-login",
			DeviceName:   "E2E Test Login",
			RegisteredAt: time.Now().Unix(),
		},
	})
	if err != nil {
		fatal("VerifySignature: %v", err)
	}
	fmt.Printf("[5/5] VerifySignature (Login) OK\n      user_id: %s\n      access_token: %s...\n",
		verResp.UserId, verResp.Tokens.AccessToken[:40])

	if regResp.UserId != verResp.UserId {
		fatal("user_id mismatch: register=%s login=%s", regResp.UserId, verResp.UserId)
	}

	fmt.Println("\n=== E2E AUTH TEST PASSED ===")
}

func solvePoW(nonce []byte, difficulty uint32) uint64 {
	buf := make([]byte, len(nonce)+8)
	copy(buf, nonce)
	for counter := uint64(0); ; counter++ {
		binary.BigEndian.PutUint64(buf[len(nonce):], counter)
		hash := sha256.Sum256(buf)
		if countLeadingZeros(hash[:]) >= int(difficulty) {
			return counter
		}
	}
}

func countLeadingZeros(data []byte) int {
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

func fingerprint(pub ed25519.PublicKey) string {
	h := sha256.Sum256(pub)
	return hex.EncodeToString(h[:])
}

func fatal(format string, args ...any) {
	fmt.Fprintf(os.Stderr, "FAIL: "+format+"\n", args...)
	os.Exit(1)
}
