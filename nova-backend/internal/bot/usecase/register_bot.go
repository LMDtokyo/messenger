package usecase

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"log/slog"
	"time"

	"github.com/google/uuid"

	"github.com/novamsg/backend/internal/bot/domain"
)

type RegisterBot struct {
	bots domain.BotRepository
}

func NewRegisterBot(bots domain.BotRepository) *RegisterBot {
	return &RegisterBot{bots: bots}
}

type RegisterBotInput struct {
	OwnerID     string
	DisplayName string
	Description string
	BotID       string
}

type RegisterBotOutput struct {
	Bot      *domain.Bot
	BotToken string
}

func (uc *RegisterBot) Execute(ctx context.Context, in RegisterBotInput) (*RegisterBotOutput, error) {
	if in.DisplayName == "" {
		return nil, ErrEmptyDisplayName
	}

	rawToken := make([]byte, 32)
	if _, err := rand.Read(rawToken); err != nil {
		return nil, err
	}
	botToken := "bot_" + hex.EncodeToString(rawToken)

	hash := sha256.Sum256([]byte(botToken))

	botID := in.BotID
	if botID == "" {
		botID = uuid.NewString()
	}

	bot := &domain.Bot{
		BotID:       botID,
		OwnerID:     in.OwnerID,
		DisplayName: in.DisplayName,
		Description: in.Description,
		TokenHash:   hash[:],
		Active:      true,
		CreatedAt:   time.Now(),
	}

	if err := uc.bots.Create(ctx, bot); err != nil {
		return nil, err
	}

	slog.Info("bot registered",
		"bot_id", bot.BotID[:min(8, len(bot.BotID))],
		"owner", in.OwnerID[:min(8, len(in.OwnerID))],
	)

	return &RegisterBotOutput{Bot: bot, BotToken: botToken}, nil
}
