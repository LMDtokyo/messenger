package repository

import (
	"context"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/novamsg/backend/internal/bot/domain"
)

type PostgresUpdateRepo struct {
	pool *pgxpool.Pool
}

func NewPostgresUpdateRepo(pool *pgxpool.Pool) *PostgresUpdateRepo {
	return &PostgresUpdateRepo{pool: pool}
}

func (r *PostgresUpdateRepo) Push(ctx context.Context, u *domain.BotUpdate) error {
	typ := u.Type
	if typ == "" {
		typ = "message"
	}
	return r.pool.QueryRow(ctx,
		`INSERT INTO bot_updates (bot_id, sender_fp, content, update_type, callback_data, message_id, created_at)
		 VALUES ($1, $2, $3, $4, $5, $6, now())
		 RETURNING update_id`,
		u.BotID, u.SenderFP, u.Content, typ, u.CallbackData, u.MessageID,
	).Scan(&u.UpdateID)
}

func (r *PostgresUpdateRepo) Poll(ctx context.Context, botID string, offset int64, limit int) ([]*domain.BotUpdate, error) {
	rows, err := r.pool.Query(ctx,
		`SELECT update_id, bot_id, sender_fp, content, update_type, callback_data, message_id, created_at
		 FROM bot_updates
		 WHERE bot_id = $1 AND update_id > $2
		 ORDER BY update_id
		 LIMIT $3`,
		botID, offset, limit,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var updates []*domain.BotUpdate
	for rows.Next() {
		u := &domain.BotUpdate{}
		if err := rows.Scan(&u.UpdateID, &u.BotID, &u.SenderFP, &u.Content, &u.Type, &u.CallbackData, &u.MessageID, &u.CreatedAt); err != nil {
			return nil, err
		}
		updates = append(updates, u)
	}
	return updates, rows.Err()
}

func (r *PostgresUpdateRepo) Cleanup(ctx context.Context, maxAge time.Duration) (int64, error) {
	tag, err := r.pool.Exec(ctx,
		`DELETE FROM bot_updates WHERE created_at < now() - $1::interval`,
		maxAge.String(),
	)
	if err != nil {
		return 0, err
	}
	return tag.RowsAffected(), nil
}
