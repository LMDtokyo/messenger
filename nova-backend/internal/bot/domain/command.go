package domain

import "context"

type BotCommand struct {
	BotID       string
	Command     string
	Description string
	SortOrder   int
}

type CommandRepository interface {
	Set(ctx context.Context, botID string, cmds []*BotCommand) error
	GetByBotID(ctx context.Context, botID string) ([]*BotCommand, error)
}
