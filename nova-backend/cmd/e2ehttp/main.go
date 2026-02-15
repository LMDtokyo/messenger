package main

import (
	"bytes"
	"crypto/ed25519"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"math/bits"
	"net/http"
	"os"
	"time"
)

func main() {
	base := "http://localhost:8080"
	if len(os.Args) > 1 {
		base = os.Args[1]
	}

	pub, priv, _ := ed25519.GenerateKey(rand.Reader)
	fp := fingerprint(pub)
	fmt.Printf("[1/5] Generated Ed25519 keypair\n      fingerprint: %s\n", fp)

	signedPreKey := make([]byte, 32)
	rand.Read(signedPreKey)
	preKeySig := ed25519.Sign(priv, signedPreKey)

	powNonce := make([]byte, 32)
	rand.Read(powNonce)
	counter := solvePoW(powNonce, 20)
	fmt.Printf("[2/5] Proof-of-Work solved (difficulty=20, counter=%d)\n", counter)

	regBody := map[string]any{
		"keyBundle": map[string]any{
			"identityKey": b64(pub),
			"signedPreKey": map[string]any{
				"key":       b64(signedPreKey),
				"signature": b64(preKeySig),
				"keyId":     1,
			},
			"oneTimePreKeys": []string{},
		},
		"proofOfWork": map[string]any{
			"algorithm":  "sha256",
			"nonce":      b64(powNonce),
			"counter":    counter,
			"difficulty": 20,
		},
		"device": map[string]any{
			"deviceId":   "e2e-http-test",
			"deviceName": "E2E HTTP Test",
		},
	}

	regResp := post(base+"/v1/auth/register", regBody)
	userID := regResp["userId"].(string)
	tokens := regResp["tokens"].(map[string]any)
	accessToken := tokens["accessToken"].(string)
	fmt.Printf("[3/5] RegisterDevice OK\n      user_id: %s\n      access_token: %s...\n", userID, accessToken[:40])

	chalResp := post(base+"/v1/auth/challenge", map[string]any{
		"identityKey": b64(pub),
	})
	nonceB64 := chalResp["nonce"].(string)
	nonce, _ := base64.StdEncoding.DecodeString(nonceB64)
	fmt.Printf("[4/5] GetChallenge OK\n      nonce: %x\n", nonce[:8])

	sig := ed25519.Sign(priv, nonce)
	verResp := post(base+"/v1/auth/verify", map[string]any{
		"identityKey": b64(pub),
		"nonce":       nonceB64,
		"signature":   b64(sig),
		"device": map[string]any{
			"deviceId":   "e2e-http-login",
			"deviceName": "E2E HTTP Login",
		},
	})
	verUserID := verResp["userId"].(string)
	verTokens := verResp["tokens"].(map[string]any)
	fmt.Printf("[5/5] VerifySignature OK\n      user_id: %s\n      access_token: %s...\n",
		verUserID, verTokens["accessToken"].(string)[:40])

	if userID != verUserID {
		fatal("user_id mismatch: register=%s login=%s", userID, verUserID)
	}

	fmt.Println("\n=== E2E HTTP AUTH TEST PASSED ===")
}

func post(url string, body any) map[string]any {
	data, _ := json.Marshal(body)
	client := &http.Client{Timeout: 30 * time.Second}
	resp, err := client.Post(url, "application/json", bytes.NewReader(data))
	if err != nil {
		fatal("POST %s: %v", url, err)
	}
	defer resp.Body.Close()
	raw, _ := io.ReadAll(resp.Body)
	if resp.StatusCode != 200 {
		fatal("POST %s: %d %s", url, resp.StatusCode, string(raw))
	}
	var result map[string]any
	json.Unmarshal(raw, &result)
	return result
}

func b64(data []byte) string {
	return base64.StdEncoding.EncodeToString(data)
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
