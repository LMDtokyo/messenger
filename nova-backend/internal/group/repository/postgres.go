package repository

import (
	"context"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/novamsg/backend/internal/group/domain"
)

type PostgresGroupRepo struct {
	pool *pgxpool.Pool
}

func NewPostgresGroupRepo(pool *pgxpool.Pool) *PostgresGroupRepo {
	return &PostgresGroupRepo{pool: pool}
}

func (r *PostgresGroupRepo) Create(ctx context.Context, group *domain.Group) error {
	_, err := r.pool.Exec(ctx,
		`INSERT INTO groups (id, name, description, creator_fingerprint, max_members, created_at)
		 VALUES ($1, $2, $3, $4, $5, $6)`,
		group.ID, group.Name, group.Description, group.CreatorFingerprint,
		group.MaxMembers, group.CreatedAt,
	)
	return err
}

func (r *PostgresGroupRepo) GetByID(ctx context.Context, id string) (*domain.Group, error) {
	var g domain.Group
	err := r.pool.QueryRow(ctx,
		`SELECT id, name, description, creator_fingerprint, max_members, created_at
		 FROM groups WHERE id = $1`, id,
	).Scan(&g.ID, &g.Name, &g.Description, &g.CreatorFingerprint, &g.MaxMembers, &g.CreatedAt)
	if err == pgx.ErrNoRows {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &g, nil
}

func (r *PostgresGroupRepo) Update(ctx context.Context, group *domain.Group) error {
	_, err := r.pool.Exec(ctx,
		`UPDATE groups SET name = $1, description = $2, max_members = $3 WHERE id = $4`,
		group.Name, group.Description, group.MaxMembers, group.ID,
	)
	return err
}

func (r *PostgresGroupRepo) Delete(ctx context.Context, id string) error {
	_, err := r.pool.Exec(ctx, `DELETE FROM groups WHERE id = $1`, id)
	return err
}

func (r *PostgresGroupRepo) ListByMember(ctx context.Context, fingerprint string, limit int) ([]*domain.Group, error) {
	if limit <= 0 || limit > 200 {
		limit = 50
	}

	rows, err := r.pool.Query(ctx,
		`SELECT g.id, g.name, g.description, g.creator_fingerprint, g.max_members, g.created_at
		 FROM groups g
		 JOIN group_members gm ON g.id = gm.group_id
		 WHERE gm.fingerprint = $1
		 ORDER BY g.created_at DESC
		 LIMIT $2`, fingerprint, limit,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var groups []*domain.Group
	for rows.Next() {
		var g domain.Group
		if err := rows.Scan(&g.ID, &g.Name, &g.Description, &g.CreatorFingerprint, &g.MaxMembers, &g.CreatedAt); err != nil {
			return nil, err
		}
		groups = append(groups, &g)
	}
	return groups, rows.Err()
}

type PostgresMemberRepo struct {
	pool *pgxpool.Pool
}

func NewPostgresMemberRepo(pool *pgxpool.Pool) *PostgresMemberRepo {
	return &PostgresMemberRepo{pool: pool}
}

func (r *PostgresMemberRepo) Add(ctx context.Context, member *domain.GroupMember) error {
	_, err := r.pool.Exec(ctx,
		`INSERT INTO group_members (group_id, fingerprint, role, joined_at)
		 VALUES ($1, $2, $3, $4)
		 ON CONFLICT (group_id, fingerprint) DO NOTHING`,
		member.GroupID, member.Fingerprint, int(member.Role), member.JoinedAt,
	)
	return err
}

func (r *PostgresMemberRepo) Remove(ctx context.Context, groupID, fingerprint string) error {
	_, err := r.pool.Exec(ctx,
		`DELETE FROM group_members WHERE group_id = $1 AND fingerprint = $2`,
		groupID, fingerprint,
	)
	return err
}

func (r *PostgresMemberRepo) GetByGroup(ctx context.Context, groupID string) ([]*domain.GroupMember, error) {
	rows, err := r.pool.Query(ctx,
		`SELECT group_id, fingerprint, role, joined_at
		 FROM group_members WHERE group_id = $1
		 ORDER BY joined_at`, groupID,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var members []*domain.GroupMember
	for rows.Next() {
		var m domain.GroupMember
		var role int
		if err := rows.Scan(&m.GroupID, &m.Fingerprint, &role, &m.JoinedAt); err != nil {
			return nil, err
		}
		m.Role = domain.MemberRole(role)
		members = append(members, &m)
	}
	return members, rows.Err()
}

func (r *PostgresMemberRepo) GetRole(ctx context.Context, groupID, fingerprint string) (domain.MemberRole, error) {
	var role int
	err := r.pool.QueryRow(ctx,
		`SELECT role FROM group_members WHERE group_id = $1 AND fingerprint = $2`,
		groupID, fingerprint,
	).Scan(&role)
	if err == pgx.ErrNoRows {
		return 0, nil
	}
	if err != nil {
		return 0, err
	}
	return domain.MemberRole(role), nil
}

func (r *PostgresMemberRepo) UpdateRole(ctx context.Context, groupID, fingerprint string, role domain.MemberRole) error {
	_, err := r.pool.Exec(ctx,
		`UPDATE group_members SET role = $1 WHERE group_id = $2 AND fingerprint = $3`,
		int(role), groupID, fingerprint,
	)
	return err
}

func (r *PostgresMemberRepo) Count(ctx context.Context, groupID string) (int, error) {
	var count int
	err := r.pool.QueryRow(ctx,
		`SELECT COUNT(*) FROM group_members WHERE group_id = $1`, groupID,
	).Scan(&count)
	return count, err
}

type PostgresInviteRepo struct {
	pool *pgxpool.Pool
}

func NewPostgresInviteRepo(pool *pgxpool.Pool) *PostgresInviteRepo {
	return &PostgresInviteRepo{pool: pool}
}

func (r *PostgresInviteRepo) Create(ctx context.Context, invite *domain.GroupInvite) error {
	_, err := r.pool.Exec(ctx,
		`INSERT INTO group_invites (id, group_id, created_by, expires_at, include_history, history_count, created_at)
		 VALUES ($1, $2, $3, $4, $5, $6, $7)`,
		invite.ID, invite.GroupID, invite.CreatedBy, invite.ExpiresAt,
		invite.IncludeHistory, invite.HistoryCount, invite.CreatedAt,
	)
	return err
}

func (r *PostgresInviteRepo) GetByID(ctx context.Context, id string) (*domain.GroupInvite, error) {
	var inv domain.GroupInvite
	err := r.pool.QueryRow(ctx,
		`SELECT id, group_id, created_by, expires_at, include_history, history_count, created_at
		 FROM group_invites WHERE id = $1`, id,
	).Scan(&inv.ID, &inv.GroupID, &inv.CreatedBy, &inv.ExpiresAt,
		&inv.IncludeHistory, &inv.HistoryCount, &inv.CreatedAt)
	if err == pgx.ErrNoRows {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &inv, nil
}

func (r *PostgresInviteRepo) Delete(ctx context.Context, id string) error {
	_, err := r.pool.Exec(ctx, `DELETE FROM group_invites WHERE id = $1`, id)
	return err
}

func memberCount(ctx context.Context, pool *pgxpool.Pool, groupID string) int {
	var c int
	pool.QueryRow(ctx, `SELECT COUNT(*) FROM group_members WHERE group_id = $1`, groupID).Scan(&c)
	return c
}

func groupWithCount(g *domain.Group, count int) *domain.Group {
	_ = count
	return g
}

func now() time.Time {
	return time.Now()
}
