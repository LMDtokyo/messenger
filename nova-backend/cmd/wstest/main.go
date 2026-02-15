package main

import (
	"bufio"
	"crypto/rand"
	"crypto/sha1"
	"encoding/base64"
	"fmt"
	"net"
	"net/http"
	"time"
)

func main() {
	keyBytes := make([]byte, 16)
	rand.Read(keyBytes)
	challengeKey := base64.StdEncoding.EncodeToString(keyBytes)

	conn, err := net.DialTimeout("tcp", "localhost:9080", 3*time.Second)
	if err != nil {
		fmt.Println("DIAL ERROR:", err)
		return
	}
	defer conn.Close()
	conn.SetDeadline(time.Now().Add(5 * time.Second))

	req, _ := http.NewRequest("GET", "http://localhost:9080/", nil)
	req.Header.Set("Upgrade", "websocket")
	req.Header.Set("Connection", "Upgrade")
	req.Header.Set("Sec-WebSocket-Key", challengeKey)
	req.Header.Set("Sec-WebSocket-Version", "13")
	req.Header.Set("Origin", "http://localhost:3000")

	fmt.Printf("Challenge key: %q\n", challengeKey)
	req.Write(conn)

	br := bufio.NewReader(conn)
	resp, err := http.ReadResponse(br, req)
	if err != nil {
		fmt.Println("READ ERROR:", err)
		return
	}

	gotAccept := resp.Header.Get("Sec-Websocket-Accept")
	expectedAccept := computeAcceptKey(challengeKey)

	fmt.Printf("Status:           %d\n", resp.StatusCode)
	fmt.Printf("Accept (server):  %q (len=%d)\n", gotAccept, len(gotAccept))
	fmt.Printf("Accept (expect):  %q (len=%d)\n", expectedAccept, len(expectedAccept))
	fmt.Printf("Match:            %v\n", gotAccept == expectedAccept)

	for i := range gotAccept {
		if i < len(expectedAccept) && gotAccept[i] != expectedAccept[i] {
			fmt.Printf("  DIFF at byte %d: server=0x%02X expected=0x%02X\n", i, gotAccept[i], expectedAccept[i])
		}
	}
	if len(gotAccept) != len(expectedAccept) {
		fmt.Printf("  LENGTH DIFF: server=%d expected=%d\n", len(gotAccept), len(expectedAccept))
	}
}

func computeAcceptKey(key string) string {
	h := sha1.New()
	h.Write([]byte(key))
	h.Write([]byte("258EAFA5-E914-47DA-95CA-5AB5DC11BE65"))
	return base64.StdEncoding.EncodeToString(h.Sum(nil))
}
