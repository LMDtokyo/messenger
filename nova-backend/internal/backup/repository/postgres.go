package repository

import (
	"context"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/novamsg/backend/internal/backup/domain"
)

type PostgresBackupRepo struct {
	pool *pgxpool.Pool
}

func NewPostgresBackupRepo(pool *pgxpool.Pool) *PostgresBackupRepo {
	return &PostgresBackupRepo{pool: pool}
}

func (r *PostgresBackupRepo) Upsert(ctx context.Context, b *domain.Backup) error {
	_, err := r.pool.Exec(ctx,
		`INSERT INTO backups (backup_id, owner_fingerprint, size_bytes, checksum_sha256, bucket, object_key, version, created_at)
		 VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
		 ON CONFLICT (owner_fingerprint) DO UPDATE SET
		   backup_id = EXCLUDED.backup_id,
		   size_bytes = EXCLUDED.size_bytes,
		   checksum_sha256 = EXCLUDED.checksum_sha256,
		   bucket = EXCLUDED.bucket,
		   object_key = EXCLUDED.object_key,
		   version = EXCLUDED.version,
		   created_at = EXCLUDED.created_at`,
		b.BackupID, b.OwnerFingerprint, b.SizeBytes, b.ChecksumSHA256,
		b.Bucket, b.ObjectKey, b.Version, b.CreatedAt,
	)
	return err
}

func (r *PostgresBackupRepo) GetLatest(ctx context.Context, ownerFingerprint string) (*domain.Backup, error) {
	var b domain.Backup
	err := r.pool.QueryRow(ctx,
		`SELECT backup_id, owner_fingerprint, size_bytes, checksum_sha256, bucket, object_key, version, created_at
		 FROM backups WHERE owner_fingerprint = $1`,
		ownerFingerprint,
	).Scan(&b.BackupID, &b.OwnerFingerprint, &b.SizeBytes, &b.ChecksumSHA256,
		&b.Bucket, &b.ObjectKey, &b.Version, &b.CreatedAt)
	if err == pgx.ErrNoRows {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &b, nil
}

func (r *PostgresBackupRepo) Delete(ctx context.Context, ownerFingerprint string) error {
	_, err := r.pool.Exec(ctx,
		`DELETE FROM backups WHERE owner_fingerprint = $1`,
		ownerFingerprint,
	)
	return err
}
