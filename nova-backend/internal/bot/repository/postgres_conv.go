package repository

import (
	"context"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/novamsg/backend/internal/bot/domain"
)

type PostgresConvRepo struct {
	pool *pgxpool.Pool
}

func NewPostgresConvRepo(pool *pgxpool.Pool) *PostgresConvRepo {
	return &PostgresConvRepo{pool: pool}
}

func (r *PostgresConvRepo) Create(ctx context.Context, c *domain.Conversation) error {
	_, err := r.pool.Exec(ctx,
		`INSERT INTO bot_conversations (bot_id, user_fingerprint, started_at)
		 VALUES ($1, $2, $3)
		 ON CONFLICT (bot_id, user_fingerprint) DO NOTHING`,
		c.BotID, c.UserFingerprint, c.StartedAt,
	)
	return err
}

func (r *PostgresConvRepo) Exists(ctx context.Context, botID, userFingerprint string) (bool, error) {
	var exists bool
	err := r.pool.QueryRow(ctx,
		`SELECT EXISTS(SELECT 1 FROM bot_conversations WHERE bot_id = $1 AND user_fingerprint = $2)`,
		botID, userFingerprint,
	).Scan(&exists)
	return exists, err
}
