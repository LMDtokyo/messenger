package main

import (
	"fmt"
	"time"

	"github.com/nats-io/nats.go"
)

func main() {
	nc, err := nats.Connect("nats://127.0.0.1:14222")
	if err != nil {
		fmt.Println("CONNECT ERROR:", err)
		return
	}
	defer nc.Close()
	fmt.Println("connected to NATS")

	testSubject := "test.pubsub.check"
	received := make(chan bool, 1)

	_, err = nc.Subscribe(testSubject, func(msg *nats.Msg) {
		fmt.Printf("RECEIVED on %s: %s\n", msg.Subject, string(msg.Data))
		received <- true
	})
	if err != nil {
		fmt.Println("SUBSCRIBE ERROR:", err)
		return
	}
	nc.Flush()
	fmt.Println("subscribed to", testSubject)

	err = nc.Publish(testSubject, []byte("hello-nats-test"))
	if err != nil {
		fmt.Println("PUBLISH ERROR:", err)
		return
	}
	nc.Flush()
	fmt.Println("published to", testSubject)

	select {
	case <-received:
		fmt.Println("OK: NATS pub/sub works correctly")
	case <-time.After(5 * time.Second):
		fmt.Println("FAIL: timeout waiting for message")
	}

	// Now test chat.messages.> subject (same as production)
	chatSubject := "chat.messages.test_user_123"
	chatReceived := make(chan bool, 1)

	_, err = nc.Subscribe(chatSubject, func(msg *nats.Msg) {
		fmt.Printf("CHAT RECEIVED on %s: %d bytes\n", msg.Subject, len(msg.Data))
		chatReceived <- true
	})
	if err != nil {
		fmt.Println("CHAT SUBSCRIBE ERROR:", err)
		return
	}
	nc.Flush()

	err = nc.Publish(chatSubject, []byte(`{"test":"message"}`))
	if err != nil {
		fmt.Println("CHAT PUBLISH ERROR:", err)
		return
	}
	nc.Flush()

	select {
	case <-chatReceived:
		fmt.Println("OK: chat.messages.* pub/sub works")
	case <-time.After(5 * time.Second):
		fmt.Println("FAIL: chat.messages.* timeout - JetStream stream might be blocking")
	}
}
