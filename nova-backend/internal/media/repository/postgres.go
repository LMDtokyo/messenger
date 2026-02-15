package repository

import (
	"context"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/novamsg/backend/internal/media/domain"
)

type PostgresMediaRepo struct {
	pool *pgxpool.Pool
}

func NewPostgresMediaRepo(pool *pgxpool.Pool) *PostgresMediaRepo {
	return &PostgresMediaRepo{pool: pool}
}

func (r *PostgresMediaRepo) Create(ctx context.Context, file *domain.MediaFile) error {
	_, err := r.pool.Exec(ctx,
		`INSERT INTO media_files (media_id, owner_fingerprint, size_bytes, content_type, bucket, object_key, status, created_at)
		 VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
		file.MediaID, file.OwnerFingerprint, file.SizeBytes, file.ContentType,
		file.Bucket, file.ObjectKey, file.Status, file.CreatedAt,
	)
	return err
}

func (r *PostgresMediaRepo) GetByID(ctx context.Context, mediaID string) (*domain.MediaFile, error) {
	var f domain.MediaFile
	err := r.pool.QueryRow(ctx,
		`SELECT media_id, owner_fingerprint, encrypted_hash, size_bytes, content_type, bucket, object_key, status, created_at
		 FROM media_files WHERE media_id = $1`,
		mediaID,
	).Scan(&f.MediaID, &f.OwnerFingerprint, &f.EncryptedHash, &f.SizeBytes,
		&f.ContentType, &f.Bucket, &f.ObjectKey, &f.Status, &f.CreatedAt)
	if err == pgx.ErrNoRows {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &f, nil
}

func (r *PostgresMediaRepo) Confirm(ctx context.Context, mediaID string, encryptedHash []byte, sizeBytes int64) error {
	_, err := r.pool.Exec(ctx,
		`UPDATE media_files SET encrypted_hash = $1, size_bytes = $2, status = $3 WHERE media_id = $4`,
		encryptedHash, sizeBytes, domain.StatusConfirmed, mediaID,
	)
	return err
}

func (r *PostgresMediaRepo) Delete(ctx context.Context, mediaID string) error {
	_, err := r.pool.Exec(ctx,
		`DELETE FROM media_files WHERE media_id = $1`,
		mediaID,
	)
	return err
}

type PostgresQuotaRepo struct {
	pool *pgxpool.Pool
}

func NewPostgresQuotaRepo(pool *pgxpool.Pool) *PostgresQuotaRepo {
	return &PostgresQuotaRepo{pool: pool}
}

func (r *PostgresQuotaRepo) Get(ctx context.Context, userFingerprint string) (*domain.Quota, error) {
	var q domain.Quota
	err := r.pool.QueryRow(ctx,
		`SELECT user_fingerprint, used_bytes, max_bytes FROM media_quotas WHERE user_fingerprint = $1`,
		userFingerprint,
	).Scan(&q.UserFingerprint, &q.UsedBytes, &q.MaxBytes)
	if err == pgx.ErrNoRows {
		return &domain.Quota{
			UserFingerprint: userFingerprint,
			UsedBytes:       0,
			MaxBytes:        domain.DefaultMaxBytes,
		}, nil
	}
	if err != nil {
		return nil, err
	}
	return &q, nil
}

func (r *PostgresQuotaRepo) IncrementUsed(ctx context.Context, userFingerprint string, bytes int64) error {
	_, err := r.pool.Exec(ctx,
		`INSERT INTO media_quotas (user_fingerprint, used_bytes, max_bytes, updated_at)
		 VALUES ($1, $2, $3, $4)
		 ON CONFLICT (user_fingerprint) DO UPDATE SET used_bytes = media_quotas.used_bytes + $2, updated_at = $4`,
		userFingerprint, bytes, domain.DefaultMaxBytes, time.Now(),
	)
	return err
}

func (r *PostgresQuotaRepo) DecrementUsed(ctx context.Context, userFingerprint string, bytes int64) error {
	_, err := r.pool.Exec(ctx,
		`UPDATE media_quotas SET used_bytes = GREATEST(0, used_bytes - $1), updated_at = $2
		 WHERE user_fingerprint = $3`,
		bytes, time.Now(), userFingerprint,
	)
	return err
}
