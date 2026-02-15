//go:build integration

package repository

import (
	"context"
	"crypto/rand"
	"fmt"
	"os"
	"testing"
	"time"

	"github.com/gocql/gocql"
	"github.com/testcontainers/testcontainers-go"
	"github.com/testcontainers/testcontainers-go/wait"

	"github.com/novamsg/backend/internal/chat/domain"
)

var testRepo *ScyllaMessageRepo

func TestMain(m *testing.M) {
	ctx := context.Background()

	req := testcontainers.ContainerRequest{
		Image:        "scylladb/scylla:6.2",
		ExposedPorts: []string{"9042/tcp"},
		Cmd:          []string{"--smp", "1", "--memory", "512M"},
		WaitingFor:   wait.ForLog("listening on addr").WithStartupTimeout(120 * time.Second),
	}
	container, err := testcontainers.GenericContainer(ctx, testcontainers.GenericContainerRequest{
		ContainerRequest: req,
		Started:          true,
	})
	if err != nil {
		fmt.Printf("failed to start scylla container: %v\n", err)
		os.Exit(1)
	}
	defer container.Terminate(ctx)

	host, _ := container.Host(ctx)
	port, _ := container.MappedPort(ctx, "9042")

	cluster := gocql.NewCluster(fmt.Sprintf("%s:%s", host, port.Port()))
	cluster.Consistency = gocql.Quorum
	cluster.Timeout = 30 * time.Second
	cluster.ConnectTimeout = 30 * time.Second

	var session *gocql.Session
	for i := 0; i < 30; i++ {
		session, err = cluster.CreateSession()
		if err == nil {
			break
		}
		time.Sleep(2 * time.Second)
	}
	if err != nil {
		fmt.Printf("failed to connect to scylla: %v\n", err)
		os.Exit(1)
	}
	defer session.Close()

	createSchema(session)
	testRepo = NewScyllaMessageRepo(session)
	os.Exit(m.Run())
}

func createSchema(session *gocql.Session) {
	session.Query(`CREATE KEYSPACE IF NOT EXISTS nova WITH replication = {'class': 'SimpleStrategy', 'replication_factor': 1}`).Exec()
	session.Query(`USE nova`).Exec()
	session.Query(`CREATE TABLE IF NOT EXISTS nova.messages (
		chat_id uuid,
		message_id timeuuid,
		timestamp timestamp,
		recipient_fingerprint text,
		sealed_sender_envelope blob,
		sender_fingerprint text,
		content_type int,
		ttl_seconds int,
		PRIMARY KEY (chat_id, timestamp, message_id)
	) WITH CLUSTERING ORDER BY (timestamp DESC, message_id DESC)`).Exec()
	session.Query(`CREATE TABLE IF NOT EXISTS nova.delivery_status (
		chat_id uuid,
		message_id timeuuid,
		recipient_fingerprint text,
		status int,
		updated_at timestamp,
		PRIMARY KEY (chat_id, message_id, recipient_fingerprint)
	)`).Exec()
	session.Query(`CREATE TABLE IF NOT EXISTS nova.user_chats (
		user_fingerprint text,
		last_message_at timestamp,
		chat_id uuid,
		unread_count counter,
		PRIMARY KEY (user_fingerprint, last_message_at, chat_id)
	)`).Exec()
}

func newTestMessage(chatID string, ts time.Time, envelope []byte) *domain.Message {
	return &domain.Message{
		ChatID:               chatID,
		MessageID:            gocql.TimeUUID().String(),
		Timestamp:            ts,
		RecipientFingerprint: "fp-recipient",
		SealedEnvelope:       envelope,
		ContentType:          1,
	}
}

func TestInsertAndGetHistory(t *testing.T) {
	chatID := gocql.TimeUUID().String()
	now := time.Now()
	envelopes := make([][]byte, 5)

	for i := 0; i < 5; i++ {
		envelopes[i] = make([]byte, 64)
		rand.Read(envelopes[i])
		msg := newTestMessage(chatID, now.Add(time.Duration(i)*time.Second), envelopes[i])
		if err := testRepo.Insert(context.Background(), msg); err != nil {
			t.Fatalf("insert %d failed: %v", i, err)
		}
	}

	msgs, err := testRepo.GetHistory(context.Background(), chatID, now.Add(10*time.Second), 50)
	if err != nil {
		t.Fatalf("get history: %v", err)
	}
	if len(msgs) != 5 {
		t.Fatalf("got %d messages, want 5", len(msgs))
	}
}

func TestGetHistory_Ordering(t *testing.T) {
	chatID := gocql.TimeUUID().String()
	base := time.Now()

	for i := 0; i < 3; i++ {
		msg := newTestMessage(chatID, base.Add(time.Duration(i)*time.Second), []byte{byte(i)})
		testRepo.Insert(context.Background(), msg)
	}

	msgs, err := testRepo.GetHistory(context.Background(), chatID, base.Add(10*time.Second), 50)
	if err != nil {
		t.Fatalf("get history: %v", err)
	}
	for i := 1; i < len(msgs); i++ {
		if msgs[i].Timestamp.After(msgs[i-1].Timestamp) {
			t.Errorf("messages not in DESC order: [%d]=%v > [%d]=%v",
				i, msgs[i].Timestamp, i-1, msgs[i-1].Timestamp)
		}
	}
}

func TestGetHistory_Limit(t *testing.T) {
	chatID := gocql.TimeUUID().String()
	base := time.Now()

	for i := 0; i < 10; i++ {
		msg := newTestMessage(chatID, base.Add(time.Duration(i)*time.Second), []byte{byte(i)})
		testRepo.Insert(context.Background(), msg)
	}

	msgs, err := testRepo.GetHistory(context.Background(), chatID, base.Add(20*time.Second), 3)
	if err != nil {
		t.Fatalf("get history: %v", err)
	}
	if len(msgs) != 3 {
		t.Errorf("got %d messages, want 3", len(msgs))
	}
}

func TestGetHistory_BeforeFilter(t *testing.T) {
	chatID := gocql.TimeUUID().String()
	t1 := time.Now()
	t2 := t1.Add(2 * time.Second)
	t3 := t1.Add(4 * time.Second)

	testRepo.Insert(context.Background(), newTestMessage(chatID, t1, []byte("m1")))
	testRepo.Insert(context.Background(), newTestMessage(chatID, t2, []byte("m2")))
	testRepo.Insert(context.Background(), newTestMessage(chatID, t3, []byte("m3")))

	msgs, err := testRepo.GetHistory(context.Background(), chatID, t2, 50)
	if err != nil {
		t.Fatalf("get history: %v", err)
	}
	if len(msgs) != 1 {
		t.Errorf("got %d messages, want 1 (only before t2)", len(msgs))
	}
}

func TestInsert_WithTTL(t *testing.T) {
	chatID := gocql.TimeUUID().String()
	msg := &domain.Message{
		ChatID:               chatID,
		MessageID:            gocql.TimeUUID().String(),
		Timestamp:            time.Now(),
		RecipientFingerprint: "fp",
		SealedEnvelope:       []byte("ttl-data"),
		ContentType:          1,
		TTLSeconds:           3600,
	}
	if err := testRepo.Insert(context.Background(), msg); err != nil {
		t.Fatalf("insert with TTL: %v", err)
	}
}

func TestUpdateDeliveryStatus(t *testing.T) {
	chatID := gocql.TimeUUID().String()
	msgID := gocql.TimeUUID().String()

	ds := &domain.DeliveryStatus{
		ChatID:               chatID,
		MessageID:            msgID,
		RecipientFingerprint: "fp",
		Status:               domain.StatusDelivered,
		UpdatedAt:            time.Now(),
	}
	if err := testRepo.UpdateDeliveryStatus(context.Background(), ds); err != nil {
		t.Fatalf("update delivery status: %v", err)
	}
}

func TestSealedEnvelopeIntegrity(t *testing.T) {
	chatID := gocql.TimeUUID().String()
	envelope := make([]byte, 1024)
	rand.Read(envelope)

	msg := newTestMessage(chatID, time.Now(), envelope)
	testRepo.Insert(context.Background(), msg)

	msgs, err := testRepo.GetHistory(context.Background(), chatID, time.Now().Add(time.Minute), 1)
	if err != nil {
		t.Fatalf("get history: %v", err)
	}
	if len(msgs) != 1 {
		t.Fatalf("got %d messages, want 1", len(msgs))
	}

	retrieved := msgs[0].SealedEnvelope
	if len(retrieved) != len(envelope) {
		t.Fatalf("envelope length: got %d, want %d", len(retrieved), len(envelope))
	}
	for i := range envelope {
		if retrieved[i] != envelope[i] {
			t.Fatalf("envelope byte[%d]: got %02x, want %02x", i, retrieved[i], envelope[i])
		}
	}
}
