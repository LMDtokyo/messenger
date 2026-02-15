package repository

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/novamsg/backend/internal/keyservice/domain"
)

type PostgresBotKeyRepo struct {
	pool *pgxpool.Pool
}

func NewPostgresBotKeyRepo(pool *pgxpool.Pool) *PostgresBotKeyRepo {
	return &PostgresBotKeyRepo{pool: pool}
}

func (r *PostgresBotKeyRepo) Store(ctx context.Context, key *domain.BotKey) error {
	_, err := r.pool.Exec(ctx,
		`INSERT INTO bot_keys (bot_id, public_key, created_at)
		 VALUES ($1, $2, now())
		 ON CONFLICT (bot_id) DO UPDATE SET
		   public_key = EXCLUDED.public_key,
		   created_at = now()`,
		key.BotID, key.PublicKey,
	)
	return err
}

func (r *PostgresBotKeyRepo) GetByBotID(ctx context.Context, botID string) (*domain.BotKey, error) {
	var key domain.BotKey
	key.BotID = botID

	err := r.pool.QueryRow(ctx,
		`SELECT public_key, created_at FROM bot_keys WHERE bot_id = $1`,
		botID,
	).Scan(&key.PublicKey, &key.CreatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &key, nil
}

func (r *PostgresBotKeyRepo) Delete(ctx context.Context, botID string) error {
	_, err := r.pool.Exec(ctx, `DELETE FROM bot_keys WHERE bot_id = $1`, botID)
	return err
}
