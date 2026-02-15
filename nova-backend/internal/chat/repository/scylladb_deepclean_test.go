//go:build integration

package repository

import (
	"context"
	"testing"
	"time"

	"github.com/gocql/gocql"

	"github.com/novamsg/backend/internal/chat/domain"
)

func insertTestMessageAndStatus(t *testing.T, chatID, msgID string, recipients []string) {
	t.Helper()
	ctx := context.Background()

	msg := &domain.Message{
		ChatID:               chatID,
		MessageID:            msgID,
		Timestamp:            time.Now(),
		RecipientFingerprint: recipients[0],
		SealedEnvelope:       []byte("encrypted-payload"),
		ContentType:          1,
	}
	if err := testRepo.Insert(ctx, msg); err != nil {
		t.Fatalf("insert message: %v", err)
	}

	for _, fp := range recipients {
		ds := &domain.DeliveryStatus{
			ChatID:               chatID,
			MessageID:            msgID,
			RecipientFingerprint: fp,
			Status:               domain.StatusDelivered,
			UpdatedAt:            time.Now(),
		}
		if err := testRepo.UpdateDeliveryStatus(ctx, ds); err != nil {
			t.Fatalf("insert delivery_status for %s: %v", fp, err)
		}
	}
}

func countRows(t *testing.T, table, chatID, msgID string) int {
	t.Helper()
	chatUUID, _ := gocql.ParseUUID(chatID)
	msgUUID, _ := gocql.ParseUUID(msgID)

	var count int
	var q string
	switch table {
	case "messages":
		q = `SELECT COUNT(*) FROM nova.messages WHERE chat_id = ? AND timestamp > ? AND timestamp < ? ALLOW FILTERING`
		err := testRepo.session.Query(q, chatUUID,
			time.Now().Add(-1*time.Hour), time.Now().Add(1*time.Hour)).Scan(&count)
		if err != nil {
			t.Fatalf("count %s: %v", table, err)
		}
		return count
	case "delivery_status":
		q = `SELECT COUNT(*) FROM nova.delivery_status WHERE chat_id = ? AND message_id = ?`
		err := testRepo.session.Query(q, chatUUID, msgUUID).Scan(&count)
		if err != nil {
			t.Fatalf("count %s: %v", table, err)
		}
	}
	return count
}

func TestDelete_DeepClean_MessagesAndDeliveryStatus(t *testing.T) {
	chatID := gocql.TimeUUID().String()
	msgID := gocql.TimeUUID().String()

	insertTestMessageAndStatus(t, chatID, msgID, []string{"fp-r1"})

	dsCount := countRows(t, "delivery_status", chatID, msgID)
	if dsCount != 1 {
		t.Fatalf("pre-delete delivery_status count = %d, want 1", dsCount)
	}

	msgs, err := testRepo.GetHistory(context.Background(), chatID, time.Now().Add(time.Minute), 50)
	if err != nil {
		t.Fatalf("get history: %v", err)
	}
	if len(msgs) != 1 {
		t.Fatalf("pre-delete messages count = %d, want 1", len(msgs))
	}

	if err := testRepo.Delete(context.Background(), chatID, msgs[0].Timestamp, msgID); err != nil {
		t.Fatalf("delete: %v", err)
	}

	msgsAfter, err := testRepo.GetHistory(context.Background(), chatID, time.Now().Add(time.Minute), 50)
	if err != nil {
		t.Fatalf("get history after: %v", err)
	}
	if len(msgsAfter) != 0 {
		t.Fatalf("post-delete messages count = %d, want 0", len(msgsAfter))
	}

	dsAfter := countRows(t, "delivery_status", chatID, msgID)
	if dsAfter != 0 {
		t.Fatalf("post-delete delivery_status count = %d, want 0 (orphaned data!)", dsAfter)
	}
}

func TestDelete_MultipleRecipients_AllCleaned(t *testing.T) {
	chatID := gocql.TimeUUID().String()
	msgID := gocql.TimeUUID().String()

	recipients := []string{"fp-multi-1", "fp-multi-2", "fp-multi-3"}
	insertTestMessageAndStatus(t, chatID, msgID, recipients)

	dsCount := countRows(t, "delivery_status", chatID, msgID)
	if dsCount != 3 {
		t.Fatalf("pre-delete delivery_status count = %d, want 3", dsCount)
	}

	msgs, _ := testRepo.GetHistory(context.Background(), chatID, time.Now().Add(time.Minute), 50)
	if err := testRepo.Delete(context.Background(), chatID, msgs[0].Timestamp, msgID); err != nil {
		t.Fatalf("delete: %v", err)
	}

	dsAfter := countRows(t, "delivery_status", chatID, msgID)
	if dsAfter != 0 {
		t.Fatalf("post-delete delivery_status count = %d, want 0 (orphaned recipients!)", dsAfter)
	}
}

func TestDelete_NoOrphanedSenderData(t *testing.T) {
	chatID := gocql.TimeUUID().String()
	msgID1 := gocql.TimeUUID().String()
	msgID2 := gocql.TimeUUID().String()

	ctx := context.Background()
	now := time.Now()

	msg1 := &domain.Message{
		ChatID:               chatID,
		MessageID:            msgID1,
		Timestamp:            now,
		RecipientFingerprint: "fp-target",
		SealedEnvelope:       []byte("msg-1-data"),
		SenderFingerprint:    "fp-sender",
		ContentType:          1,
	}
	msg2 := &domain.Message{
		ChatID:               chatID,
		MessageID:            msgID2,
		Timestamp:            now.Add(time.Second),
		RecipientFingerprint: "fp-target",
		SealedEnvelope:       []byte("msg-2-data"),
		SenderFingerprint:    "fp-sender",
		ContentType:          1,
	}

	if err := testRepo.Insert(ctx, msg1); err != nil {
		t.Fatalf("insert msg1: %v", err)
	}
	if err := testRepo.Insert(ctx, msg2); err != nil {
		t.Fatalf("insert msg2: %v", err)
	}

	msgsAll, _ := testRepo.GetHistory(ctx, chatID, now.Add(time.Minute), 50)
	if len(msgsAll) != 2 {
		t.Fatalf("pre-delete: got %d messages, want 2", len(msgsAll))
	}

	if err := testRepo.Delete(ctx, chatID, now, msgID1); err != nil {
		t.Fatalf("delete msg1: %v", err)
	}

	msgsAfter, _ := testRepo.GetHistory(ctx, chatID, now.Add(time.Minute), 50)
	if len(msgsAfter) != 1 {
		t.Fatalf("post-delete: got %d messages, want 1", len(msgsAfter))
	}
	if msgsAfter[0].MessageID != msgID2 {
		t.Fatalf("remaining message_id = %s, want %s", msgsAfter[0].MessageID, msgID2)
	}
}
