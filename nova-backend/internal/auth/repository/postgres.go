package repository

import (
	"context"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/novamsg/backend/internal/auth/domain"
)

type PostgresUserRepo struct {
	pool *pgxpool.Pool
}

func NewPostgresUserRepo(pool *pgxpool.Pool) *PostgresUserRepo {
	return &PostgresUserRepo{pool: pool}
}

func (r *PostgresUserRepo) Create(ctx context.Context, user *domain.User, bundle *domain.KeyBundle) error {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	_, err = tx.Exec(ctx,
		`INSERT INTO users (id, public_key, display_name, created_at) VALUES ($1, $2, $3, $4)`,
		user.ID, user.PublicKey, user.DisplayName, user.CreatedAt,
	)
	if err != nil {
		return err
	}

	_, err = tx.Exec(ctx,
		`INSERT INTO key_bundles (user_id, signed_pre_key, signed_pre_key_sig, signed_pre_key_id, created_at)
		 VALUES ($1, $2, $3, $4, $5)`,
		user.ID, bundle.SignedPreKey.Key, bundle.SignedPreKey.Signature,
		bundle.SignedPreKey.KeyID, user.CreatedAt,
	)
	if err != nil {
		return err
	}

	for _, otpk := range bundle.OneTimePreKeys {
		_, err = tx.Exec(ctx,
			`INSERT INTO one_time_pre_keys (user_id, key) VALUES ($1, $2)`,
			user.ID, otpk,
		)
		if err != nil {
			return err
		}
	}

	return tx.Commit(ctx)
}

func (r *PostgresUserRepo) GetByPublicKey(ctx context.Context, publicKey []byte) (*domain.User, error) {
	var u domain.User
	err := r.pool.QueryRow(ctx,
		`SELECT id, public_key, display_name, created_at FROM users WHERE public_key = $1`,
		publicKey,
	).Scan(&u.ID, &u.PublicKey, &u.DisplayName, &u.CreatedAt)
	if err != nil {
		return nil, err
	}
	return &u, nil
}

func (r *PostgresUserRepo) GetByID(ctx context.Context, id string) (*domain.User, error) {
	var u domain.User
	err := r.pool.QueryRow(ctx,
		`SELECT id, public_key, display_name, created_at FROM users WHERE id = $1`,
		id,
	).Scan(&u.ID, &u.PublicKey, &u.DisplayName, &u.CreatedAt)
	if err != nil {
		return nil, err
	}
	return &u, nil
}

func (r *PostgresUserRepo) Exists(ctx context.Context, publicKey []byte) (bool, error) {
	var exists bool
	err := r.pool.QueryRow(ctx,
		`SELECT EXISTS(SELECT 1 FROM users WHERE public_key = $1)`,
		publicKey,
	).Scan(&exists)
	return exists, err
}

func (r *PostgresUserRepo) Delete(ctx context.Context, id string) error {
	_, err := r.pool.Exec(ctx, `DELETE FROM users WHERE id = $1`, id)
	return err
}

type PostgresSessionRepo struct {
	pool *pgxpool.Pool
}

func NewPostgresSessionRepo(pool *pgxpool.Pool) *PostgresSessionRepo {
	return &PostgresSessionRepo{pool: pool}
}

func (r *PostgresSessionRepo) Create(ctx context.Context, s *domain.Session) error {
	_, err := r.pool.Exec(ctx,
		`INSERT INTO sessions (user_id, device_id, device_name, refresh_token, created_at)
		 VALUES ($1, $2, $3, $4, $5)`,
		s.UserID, s.DeviceID, s.DeviceName, s.RefreshToken, s.CreatedAt,
	)
	return err
}

func (r *PostgresSessionRepo) GetByRefreshToken(ctx context.Context, token string) (*domain.Session, error) {
	var s domain.Session
	err := r.pool.QueryRow(ctx,
		`SELECT id, user_id, device_id, device_name, refresh_token, created_at
		 FROM sessions WHERE refresh_token = $1`,
		token,
	).Scan(&s.ID, &s.UserID, &s.DeviceID, &s.DeviceName, &s.RefreshToken, &s.CreatedAt)
	if err != nil {
		return nil, err
	}
	return &s, nil
}

func (r *PostgresSessionRepo) ListByUserID(ctx context.Context, userID string) ([]*domain.Session, error) {
	rows, err := r.pool.Query(ctx,
		`SELECT id, user_id, device_id, device_name, refresh_token, created_at
		 FROM sessions WHERE user_id = $1 ORDER BY created_at DESC`,
		userID,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var sessions []*domain.Session
	for rows.Next() {
		var s domain.Session
		if err := rows.Scan(&s.ID, &s.UserID, &s.DeviceID, &s.DeviceName, &s.RefreshToken, &s.CreatedAt); err != nil {
			return nil, err
		}
		sessions = append(sessions, &s)
	}
	return sessions, rows.Err()
}

func (r *PostgresSessionRepo) DeleteByDeviceID(ctx context.Context, userID, deviceID string) error {
	_, err := r.pool.Exec(ctx,
		`DELETE FROM sessions WHERE user_id = $1 AND device_id = $2`,
		userID, deviceID,
	)
	return err
}

func (r *PostgresSessionRepo) DeleteAllByUserID(ctx context.Context, userID string) error {
	_, err := r.pool.Exec(ctx,
		`DELETE FROM sessions WHERE user_id = $1`,
		userID,
	)
	return err
}

func (r *PostgresSessionRepo) ExistsByDevice(ctx context.Context, userID, deviceID string) (bool, error) {
	var exists bool
	err := r.pool.QueryRow(ctx,
		`SELECT EXISTS(SELECT 1 FROM sessions WHERE user_id = $1 AND device_id = $2)`,
		userID, deviceID,
	).Scan(&exists)
	return exists, err
}
