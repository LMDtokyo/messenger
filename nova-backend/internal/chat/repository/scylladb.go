package repository

import (
	"context"
	"fmt"
	"time"

	"github.com/gocql/gocql"

	"github.com/novamsg/backend/internal/chat/domain"
)

type ScyllaMessageRepo struct {
	session *gocql.Session
}

func NewScyllaMessageRepo(session *gocql.Session) *ScyllaMessageRepo {
	return &ScyllaMessageRepo{session: session}
}

func (r *ScyllaMessageRepo) Insert(ctx context.Context, msg *domain.Message) error {
	msgUUID, err := gocql.ParseUUID(msg.MessageID)
	if err != nil {
		return fmt.Errorf("invalid message_id: %w", err)
	}

	q := r.session.Query(
		`INSERT INTO messages (chat_id, message_id, timestamp, recipient_fingerprint,
		 sealed_sender_envelope, sender_fingerprint, content_type, ttl_seconds)
		 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
		msg.ChatID,
		msgUUID,
		msg.Timestamp,
		msg.RecipientFingerprint,
		msg.SealedEnvelope,
		msg.SenderFingerprint,
		msg.ContentType,
		msg.TTLSeconds,
	).WithContext(ctx).Consistency(gocql.Quorum)

	if msg.TTLSeconds > 0 {
		q = q.DefaultTimestamp(false)
		q = r.session.Query(
			`INSERT INTO messages (chat_id, message_id, timestamp, recipient_fingerprint,
			 sealed_sender_envelope, sender_fingerprint, content_type, ttl_seconds)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?) USING TTL ?`,
			msg.ChatID,
			msgUUID,
			msg.Timestamp,
			msg.RecipientFingerprint,
			msg.SealedEnvelope,
			msg.SenderFingerprint,
			msg.ContentType,
			msg.TTLSeconds,
			msg.TTLSeconds,
		).WithContext(ctx).Consistency(gocql.Quorum)
	}

	return q.Exec()
}

func (r *ScyllaMessageRepo) GetHistory(ctx context.Context, chatID string, before time.Time, limit int) ([]*domain.Message, error) {
	iter := r.session.Query(
		`SELECT chat_id, message_id, timestamp, recipient_fingerprint,
		 sealed_sender_envelope, sender_fingerprint, content_type, ttl_seconds
		 FROM messages WHERE chat_id = ? AND timestamp < ?
		 ORDER BY timestamp DESC LIMIT ?`,
		chatID, before, limit,
	).WithContext(ctx).Consistency(gocql.One).Iter()

	var messages []*domain.Message
	var (
		cID               string
		mID               gocql.UUID
		ts                time.Time
		recipient, sender string
		envelope          []byte
		contentType       int
		ttl               int
	)

	for iter.Scan(&cID, &mID, &ts, &recipient, &envelope, &sender, &contentType, &ttl) {
		messages = append(messages, &domain.Message{
			ChatID:               cID,
			MessageID:            mID.String(),
			Timestamp:            ts,
			RecipientFingerprint: recipient,
			SealedEnvelope:       envelope,
			SenderFingerprint:    sender,
			ContentType:          uint8(contentType),
			TTLSeconds:           ttl,
		})
	}

	if err := iter.Close(); err != nil {
		return nil, err
	}
	return messages, nil
}

func (r *ScyllaMessageRepo) SearchByRange(ctx context.Context, chatID string, from, to time.Time, limit int) ([]*domain.Message, error) {
	iter := r.session.Query(
		`SELECT chat_id, message_id, timestamp, recipient_fingerprint,
		 sealed_sender_envelope, sender_fingerprint, content_type, ttl_seconds
		 FROM messages WHERE chat_id = ? AND timestamp >= ? AND timestamp <= ?
		 ORDER BY timestamp DESC LIMIT ?`,
		chatID, from, to, limit,
	).WithContext(ctx).Consistency(gocql.One).Iter()

	var messages []*domain.Message
	var (
		cID               string
		mID               gocql.UUID
		ts                time.Time
		recipient, sender string
		envelope          []byte
		contentType, ttl  int
	)

	for iter.Scan(&cID, &mID, &ts, &recipient, &envelope, &sender, &contentType, &ttl) {
		messages = append(messages, &domain.Message{
			ChatID:               cID,
			MessageID:            mID.String(),
			Timestamp:            ts,
			RecipientFingerprint: recipient,
			SealedEnvelope:       envelope,
			SenderFingerprint:    sender,
			ContentType:          uint8(contentType),
			TTLSeconds:           ttl,
		})
	}

	if err := iter.Close(); err != nil {
		return nil, err
	}
	return messages, nil
}

func (r *ScyllaMessageRepo) Delete(ctx context.Context, chatID string, timestamp time.Time, messageID string) error {
	msgUUID, err := gocql.ParseUUID(messageID)
	if err != nil {
		return fmt.Errorf("invalid message_id: %w", err)
	}

	if err := r.session.Query(
		`DELETE FROM messages WHERE chat_id = ? AND timestamp = ? AND message_id = ?`,
		chatID, timestamp, msgUUID,
	).WithContext(ctx).Consistency(gocql.Quorum).Exec(); err != nil {
		return err
	}

	return r.session.Query(
		`DELETE FROM delivery_status WHERE chat_id = ? AND message_id = ?`,
		chatID, msgUUID,
	).WithContext(ctx).Consistency(gocql.Quorum).Exec()
}

func (r *ScyllaMessageRepo) UpdateDeliveryStatus(ctx context.Context, ds *domain.DeliveryStatus) error {
	msgUUID, err := gocql.ParseUUID(ds.MessageID)
	if err != nil {
		return fmt.Errorf("invalid message_id: %w", err)
	}

	return r.session.Query(
		`INSERT INTO delivery_status (chat_id, message_id, recipient_fingerprint, status, updated_at)
		 VALUES (?, ?, ?, ?, ?)`,
		ds.ChatID, msgUUID, ds.RecipientFingerprint, ds.Status, ds.UpdatedAt,
	).WithContext(ctx).Consistency(gocql.Quorum).Exec()
}

func (r *ScyllaMessageRepo) IncrementUnread(ctx context.Context, userFingerprint, chatID string) error {
	return r.session.Query(
		`UPDATE user_chats SET unread_count = unread_count + 1
		 WHERE user_fingerprint = ? AND last_message_at = ? AND chat_id = ?`,
		userFingerprint, time.Now(), chatID,
	).WithContext(ctx).Exec()
}

func (r *ScyllaMessageRepo) GetUserChats(ctx context.Context, userFingerprint string, limit int) ([]*domain.UserChat, error) {
	if limit <= 0 || limit > 500 {
		limit = 100
	}

	iter := r.session.Query(
		`SELECT chat_id, last_message_at, unread_count
		 FROM user_chats WHERE user_fingerprint = ?
		 ORDER BY last_message_at DESC LIMIT ?`,
		userFingerprint, limit,
	).WithContext(ctx).Consistency(gocql.One).Iter()

	seen := make(map[string]bool)
	var chats []*domain.UserChat
	var (
		chatID string
		lastAt time.Time
		unread int64
	)

	for iter.Scan(&chatID, &lastAt, &unread) {
		if seen[chatID] {
			continue
		}
		seen[chatID] = true
		chats = append(chats, &domain.UserChat{
			ChatID:        chatID,
			LastMessageAt: lastAt,
			UnreadCount:   unread,
		})
	}

	if err := iter.Close(); err != nil {
		return nil, err
	}
	return chats, nil
}
