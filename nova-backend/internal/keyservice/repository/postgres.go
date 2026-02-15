package repository

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/novamsg/backend/internal/keyservice/domain"
)

type PostgresKeyBundleRepo struct {
	pool *pgxpool.Pool
}

func NewPostgresKeyBundleRepo(pool *pgxpool.Pool) *PostgresKeyBundleRepo {
	return &PostgresKeyBundleRepo{pool: pool}
}

func (r *PostgresKeyBundleRepo) Store(ctx context.Context, bundle *domain.KeyBundle) error {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	_, err = tx.Exec(ctx,
		`INSERT INTO key_bundles (user_id, signed_pre_key, signed_pre_key_sig, signed_pre_key_id, created_at)
		 VALUES ($1, $2, $3, $4, now())
		 ON CONFLICT (user_id) DO UPDATE SET
		   signed_pre_key = EXCLUDED.signed_pre_key,
		   signed_pre_key_sig = EXCLUDED.signed_pre_key_sig,
		   signed_pre_key_id = EXCLUDED.signed_pre_key_id,
		   created_at = now()`,
		bundle.UserFingerprint,
		bundle.SignedPreKey.Key,
		bundle.SignedPreKey.Signature,
		bundle.SignedPreKey.KeyID,
	)
	if err != nil {
		return err
	}

	for _, otpKey := range bundle.OneTimePreKeys {
		_, err = tx.Exec(ctx,
			`INSERT INTO one_time_pre_keys (user_id, key) VALUES ($1, $2)`,
			bundle.UserFingerprint, otpKey,
		)
		if err != nil {
			return err
		}
	}

	return tx.Commit(ctx)
}

func (r *PostgresKeyBundleRepo) GetByFingerprint(ctx context.Context, fingerprint string) (*domain.KeyBundle, error) {
	var bundle domain.KeyBundle
	bundle.UserFingerprint = fingerprint

	err := r.pool.QueryRow(ctx,
		`SELECT signed_pre_key, signed_pre_key_sig, signed_pre_key_id
		 FROM key_bundles WHERE user_id = $1`,
		fingerprint,
	).Scan(
		&bundle.SignedPreKey.Key,
		&bundle.SignedPreKey.Signature,
		&bundle.SignedPreKey.KeyID,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, err
	}
	if err != nil {
		return nil, err
	}

	return &bundle, nil
}

func (r *PostgresKeyBundleRepo) ConsumeOneTimePreKey(ctx context.Context, fingerprint string) ([]byte, error) {
	var keyData []byte
	err := r.pool.QueryRow(ctx,
		`DELETE FROM one_time_pre_keys
		 WHERE id = (
		   SELECT id FROM one_time_pre_keys
		   WHERE user_id = $1 AND used = false
		   ORDER BY id ASC
		   LIMIT 1
		   FOR UPDATE SKIP LOCKED
		 )
		 RETURNING key`,
		fingerprint,
	).Scan(&keyData)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return keyData, nil
}

func (r *PostgresKeyBundleRepo) CountUnusedPreKeys(ctx context.Context, fingerprint string) (int, error) {
	var count int
	err := r.pool.QueryRow(ctx,
		`SELECT COUNT(*) FROM one_time_pre_keys WHERE user_id = $1 AND used = false`,
		fingerprint,
	).Scan(&count)
	return count, err
}

func (r *PostgresKeyBundleRepo) DeleteByUserID(ctx context.Context, userID string) error {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	_, err = tx.Exec(ctx, `DELETE FROM one_time_pre_keys WHERE user_id = $1`, userID)
	if err != nil {
		return err
	}
	_, err = tx.Exec(ctx, `DELETE FROM key_bundles WHERE user_id = $1`, userID)
	if err != nil {
		return err
	}

	return tx.Commit(ctx)
}
