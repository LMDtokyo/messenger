package repository

import (
	"context"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/novamsg/backend/internal/user/domain"
)

type PostgresContactRepo struct {
	pool *pgxpool.Pool
}

func NewPostgresContactRepo(pool *pgxpool.Pool) *PostgresContactRepo {
	return &PostgresContactRepo{pool: pool}
}

func (r *PostgresContactRepo) Upsert(ctx context.Context, c *domain.Contact) error {
	if c.Version == 0 {
		_, err := r.pool.Exec(ctx,
			`INSERT INTO contacts (owner_id, fingerprint, display_name, public_key, avatar_url, added_at, verified, updated_at, deleted, version)
			 VALUES ($1, $2, $3, $4, $5, $6, $7, now(), false, 1)
			 ON CONFLICT (owner_id, fingerprint) DO NOTHING`,
			c.OwnerID, c.Fingerprint, c.DisplayName, c.PublicKey, c.AvatarURL, c.AddedAt, c.Verified,
		)
		return err
	}

	tag, err := r.pool.Exec(ctx,
		`UPDATE contacts SET
		   display_name = $3,
		   public_key = $4,
		   avatar_url = $5,
		   verified = $6,
		   updated_at = now(),
		   deleted = false,
		   version = version + 1
		 WHERE owner_id = $1 AND fingerprint = $2 AND version = $7`,
		c.OwnerID, c.Fingerprint, c.DisplayName, c.PublicKey, c.AvatarURL, c.Verified, c.Version,
	)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return domain.ErrVersionConflict
	}
	return nil
}

func (r *PostgresContactRepo) Delete(ctx context.Context, ownerID, fingerprint string) error {
	_, err := r.pool.Exec(ctx,
		`UPDATE contacts SET deleted = true, updated_at = now()
		 WHERE owner_id = $1 AND fingerprint = $2`,
		ownerID, fingerprint,
	)
	return err
}

func (r *PostgresContactRepo) GetAll(ctx context.Context, ownerID string) ([]*domain.Contact, error) {
	rows, err := r.pool.Query(ctx,
		`SELECT owner_id, fingerprint, display_name, public_key, avatar_url, added_at, verified, updated_at, version
		 FROM contacts WHERE owner_id = $1 AND deleted = false
		 ORDER BY added_at DESC`,
		ownerID,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var contacts []*domain.Contact
	for rows.Next() {
		var c domain.Contact
		if err := rows.Scan(&c.OwnerID, &c.Fingerprint, &c.DisplayName, &c.PublicKey,
			&c.AvatarURL, &c.AddedAt, &c.Verified, &c.UpdatedAt, &c.Version); err != nil {
			return nil, err
		}
		contacts = append(contacts, &c)
	}
	return contacts, rows.Err()
}

func (r *PostgresContactRepo) GetUpdatedSince(ctx context.Context, ownerID string, since time.Time) ([]*domain.Contact, error) {
	rows, err := r.pool.Query(ctx,
		`SELECT owner_id, fingerprint, display_name, public_key, avatar_url, added_at, verified, updated_at, version, deleted
		 FROM contacts WHERE owner_id = $1 AND updated_at > $2
		 ORDER BY updated_at ASC`,
		ownerID, since,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var contacts []*domain.Contact
	for rows.Next() {
		var c domain.Contact
		if err := rows.Scan(&c.OwnerID, &c.Fingerprint, &c.DisplayName, &c.PublicKey,
			&c.AvatarURL, &c.AddedAt, &c.Verified, &c.UpdatedAt, &c.Version, &c.Deleted); err != nil {
			return nil, err
		}
		contacts = append(contacts, &c)
	}
	return contacts, rows.Err()
}
