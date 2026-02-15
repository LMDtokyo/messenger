package repository

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/novamsg/backend/internal/bot/domain"
)

type PostgresBotRepo struct {
	pool *pgxpool.Pool
}

func NewPostgresBotRepo(pool *pgxpool.Pool) *PostgresBotRepo {
	return &PostgresBotRepo{pool: pool}
}

func (r *PostgresBotRepo) Create(ctx context.Context, b *domain.Bot) error {
	_, err := r.pool.Exec(ctx,
		`INSERT INTO bots (bot_id, owner_id, display_name, description, avatar_url, token_hash, active, created_at)
		 VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
		b.BotID, b.OwnerID, b.DisplayName, b.Description, b.AvatarURL,
		b.TokenHash, b.Active, b.CreatedAt,
	)
	return err
}

func (r *PostgresBotRepo) GetByID(ctx context.Context, botID string) (*domain.Bot, error) {
	row := r.pool.QueryRow(ctx,
		`SELECT bot_id, owner_id, display_name, description, avatar_url, token_hash, active, created_at
		 FROM bots WHERE bot_id = $1`, botID)

	b := &domain.Bot{}
	err := row.Scan(&b.BotID, &b.OwnerID, &b.DisplayName, &b.Description,
		&b.AvatarURL, &b.TokenHash, &b.Active, &b.CreatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, domain.ErrBotNotFound
	}
	return b, err
}

func (r *PostgresBotRepo) GetByTokenHash(ctx context.Context, hash []byte) (*domain.Bot, error) {
	row := r.pool.QueryRow(ctx,
		`SELECT bot_id, owner_id, display_name, description, avatar_url, token_hash, active, created_at
		 FROM bots WHERE token_hash = $1 AND active = true`, hash)

	b := &domain.Bot{}
	err := row.Scan(&b.BotID, &b.OwnerID, &b.DisplayName, &b.Description,
		&b.AvatarURL, &b.TokenHash, &b.Active, &b.CreatedAt)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, domain.ErrBotNotFound
	}
	return b, err
}

func (r *PostgresBotRepo) ListByOwner(ctx context.Context, ownerID string) ([]*domain.Bot, error) {
	rows, err := r.pool.Query(ctx,
		`SELECT bot_id, owner_id, display_name, description, avatar_url, token_hash, active, created_at
		 FROM bots WHERE owner_id = $1 ORDER BY created_at DESC`, ownerID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var bots []*domain.Bot
	for rows.Next() {
		b := &domain.Bot{}
		if err := rows.Scan(&b.BotID, &b.OwnerID, &b.DisplayName, &b.Description,
			&b.AvatarURL, &b.TokenHash, &b.Active, &b.CreatedAt); err != nil {
			return nil, err
		}
		bots = append(bots, b)
	}
	return bots, rows.Err()
}

func (r *PostgresBotRepo) ListByOwnerPaged(ctx context.Context, ownerID string, offset, limit int) ([]*domain.Bot, int, error) {
	var total int
	err := r.pool.QueryRow(ctx,
		`SELECT COUNT(*) FROM bots WHERE owner_id = $1`, ownerID).Scan(&total)
	if err != nil {
		return nil, 0, err
	}

	rows, err := r.pool.Query(ctx,
		`SELECT bot_id, owner_id, display_name, description, avatar_url, token_hash, active, created_at
		 FROM bots WHERE owner_id = $1 ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
		ownerID, limit, offset)
	if err != nil {
		return nil, 0, err
	}
	defer rows.Close()

	var bots []*domain.Bot
	for rows.Next() {
		b := &domain.Bot{}
		if err := rows.Scan(&b.BotID, &b.OwnerID, &b.DisplayName, &b.Description,
			&b.AvatarURL, &b.TokenHash, &b.Active, &b.CreatedAt); err != nil {
			return nil, 0, err
		}
		bots = append(bots, b)
	}
	return bots, total, rows.Err()
}

func (r *PostgresBotRepo) Deactivate(ctx context.Context, botID string) error {
	tag, err := r.pool.Exec(ctx,
		`UPDATE bots SET active = false WHERE bot_id = $1`, botID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return domain.ErrBotNotFound
	}
	return nil
}
