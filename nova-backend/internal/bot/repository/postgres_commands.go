package repository

import (
	"context"

	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/novamsg/backend/internal/bot/domain"
)

type PostgresCommandRepo struct {
	pool *pgxpool.Pool
}

func NewPostgresCommandRepo(pool *pgxpool.Pool) *PostgresCommandRepo {
	return &PostgresCommandRepo{pool: pool}
}

func (r *PostgresCommandRepo) Set(ctx context.Context, botID string, cmds []*domain.BotCommand) error {
	tx, err := r.pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)

	if _, err := tx.Exec(ctx, `DELETE FROM bot_commands WHERE bot_id = $1`, botID); err != nil {
		return err
	}

	for i, c := range cmds {
		_, err := tx.Exec(ctx,
			`INSERT INTO bot_commands (bot_id, command, description, sort_order) VALUES ($1, $2, $3, $4)`,
			botID, c.Command, c.Description, i,
		)
		if err != nil {
			return err
		}
	}

	return tx.Commit(ctx)
}

func (r *PostgresCommandRepo) GetByBotID(ctx context.Context, botID string) ([]*domain.BotCommand, error) {
	rows, err := r.pool.Query(ctx,
		`SELECT bot_id, command, description, sort_order
		 FROM bot_commands WHERE bot_id = $1 ORDER BY sort_order`,
		botID,
	)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var cmds []*domain.BotCommand
	for rows.Next() {
		c := &domain.BotCommand{}
		if err := rows.Scan(&c.BotID, &c.Command, &c.Description, &c.SortOrder); err != nil {
			return nil, err
		}
		cmds = append(cmds, c)
	}
	return cmds, rows.Err()
}
