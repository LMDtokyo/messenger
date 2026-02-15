package usecase

import (
	"context"
	"crypto/sha256"
	"strings"

	"github.com/novamsg/backend/internal/bot/domain"
)

type SetCommands struct {
	bots domain.BotRepository
	cmds domain.CommandRepository
}

func NewSetCommands(bots domain.BotRepository, cmds domain.CommandRepository) *SetCommands {
	return &SetCommands{bots: bots, cmds: cmds}
}

type SetCommandsInput struct {
	BotToken string
	Commands []CommandEntry
}

type CommandEntry struct {
	Command     string
	Description string
}

func (uc *SetCommands) Execute(ctx context.Context, in SetCommandsInput) error {
	if in.BotToken == "" {
		return ErrEmptyToken
	}
	if len(in.Commands) > 30 {
		return ErrTooManyCommands
	}

	hash := sha256.Sum256([]byte(in.BotToken))
	bot, err := uc.bots.GetByTokenHash(ctx, hash[:])
	if err != nil {
		return err
	}
	if !bot.Active {
		return domain.ErrBotInactive
	}

	cmds := make([]*domain.BotCommand, len(in.Commands))
	for i, c := range in.Commands {
		cmd := strings.TrimSpace(c.Command)
		if !strings.HasPrefix(cmd, "/") {
			return ErrInvalidCommand
		}
		cmds[i] = &domain.BotCommand{
			BotID:       bot.BotID,
			Command:     cmd,
			Description: c.Description,
			SortOrder:   i,
		}
	}

	return uc.cmds.Set(ctx, bot.BotID, cmds)
}
