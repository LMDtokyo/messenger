package repository

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/novamsg/backend/internal/bot/domain"
)

type PostgresWebhookRepo struct {
	pool *pgxpool.Pool
}

func NewPostgresWebhookRepo(pool *pgxpool.Pool) *PostgresWebhookRepo {
	return &PostgresWebhookRepo{pool: pool}
}

func (r *PostgresWebhookRepo) Set(ctx context.Context, w *domain.Webhook) error {
	_, err := r.pool.Exec(ctx,
		`INSERT INTO bot_webhooks (bot_id, url, secret)
		 VALUES ($1, $2, $3)
		 ON CONFLICT (bot_id) DO UPDATE SET
		   url = EXCLUDED.url,
		   secret = EXCLUDED.secret`,
		w.BotID, w.URL, w.Secret,
	)
	return err
}

func (r *PostgresWebhookRepo) Get(ctx context.Context, botID string) (*domain.Webhook, error) {
	var w domain.Webhook
	w.BotID = botID

	err := r.pool.QueryRow(ctx,
		`SELECT url, secret FROM bot_webhooks WHERE bot_id = $1`, botID,
	).Scan(&w.URL, &w.Secret)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &w, nil
}

func (r *PostgresWebhookRepo) Delete(ctx context.Context, botID string) error {
	_, err := r.pool.Exec(ctx, `DELETE FROM bot_webhooks WHERE bot_id = $1`, botID)
	return err
}
