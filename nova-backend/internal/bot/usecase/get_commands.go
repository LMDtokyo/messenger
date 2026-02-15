package usecase

import (
	"context"

	"github.com/novamsg/backend/internal/bot/domain"
)

type GetCommands struct {
	cmds domain.CommandRepository
}

func NewGetCommands(cmds domain.CommandRepository) *GetCommands {
	return &GetCommands{cmds: cmds}
}

func (uc *GetCommands) Execute(ctx context.Context, botID string) ([]*domain.BotCommand, error) {
	if botID == "" {
		return nil, ErrEmptyBotID
	}
	return uc.cmds.GetByBotID(ctx, botID)
}
