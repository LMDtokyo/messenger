package usecase

import (
	"context"
	"fmt"
	"log/slog"
	"regexp"
	"strings"
	"time"

	"github.com/redis/go-redis/v9"

	"github.com/novamsg/backend/internal/bot/domain"
)

type NovaFatherOutput struct {
	Reply         string
	InlineButtons []InlineButton
}

type InlineButton struct {
	Text     string
	Callback string
}

type NovaFather struct {
	bots     domain.BotRepository
	register *RegisterBot
	rdb      *redis.Client
}

func NewNovaFather(bots domain.BotRepository, register *RegisterBot, rdb *redis.Client) *NovaFather {
	return &NovaFather{bots: bots, register: register, rdb: rdb}
}

func (nf *NovaFather) EnsureExists(ctx context.Context) error {
	_, err := nf.bots.GetByID(ctx, domain.NovaFatherBotID)
	if err == nil {
		return nil
	}
	seed := &domain.Bot{
		BotID:       domain.NovaFatherBotID,
		OwnerID:     "system",
		DisplayName: domain.NovaFatherDisplayName,
		Description: domain.NovaFatherDescription,
		TokenHash:   make([]byte, 32),
		Active:      true,
		CreatedAt:   time.Now(),
	}
	return nf.bots.Create(ctx, seed)
}

const (
	statePrefix = "novafather:state:"
	stateTTL    = 10 * time.Minute
	botSuffix   = "_bot"
	botsPerPage = 10
)

var usernameRe = regexp.MustCompile(`^[a-z][a-z0-9_]{1,30}$`)

type nfState struct {
	Step        string
	DisplayName string
	Extra       string
}

func (nf *NovaFather) HandleCommand(ctx context.Context, senderFP, content string) (*NovaFatherOutput, error) {
	cmd := strings.TrimSpace(content)

	if strings.HasPrefix(cmd, "mybots_page:") {
		var page int
		fmt.Sscanf(cmd, "mybots_page:%d", &page)
		return nf.handleMyBotsPage(ctx, senderFP, page)
	}

	if strings.HasPrefix(cmd, "/") {
		nf.clearState(ctx, senderFP)
		switch cmd {
		case "/start":
			return nf.handleStart(), nil
		case "/newbot":
			return nf.handleNewBot(ctx, senderFP)
		case "/mybots":
			return nf.handleMyBotsPage(ctx, senderFP, 0)
		case "/help":
			return nf.handleHelp(), nil
		default:
			return nf.handleUnknown(), nil
		}
	}

	return nf.handleStatefulInput(ctx, senderFP, cmd)
}

func (nf *NovaFather) handleStart() *NovaFatherOutput {
	return &NovaFatherOutput{
		Reply: "Добро пожаловать в NovaFather — систему управления ботами Nova Messenger.\n\nВыберите действие:",
		InlineButtons: []InlineButton{
			{Text: "Создать бота", Callback: "/newbot"},
			{Text: "Мои боты", Callback: "/mybots"},
			{Text: "Помощь", Callback: "/help"},
		},
	}
}

func (nf *NovaFather) handleNewBot(ctx context.Context, senderFP string) (*NovaFatherOutput, error) {
	nf.setState(ctx, senderFP, "awaiting_name", "", "")
	return &NovaFatherOutput{
		Reply: "Создание нового бота.\n\nВведите отображаемое имя бота:",
	}, nil
}

func (nf *NovaFather) handleMyBotsPage(ctx context.Context, senderFP string, page int) (*NovaFatherOutput, error) {
	offset := page * botsPerPage
	bots, total, err := nf.bots.ListByOwnerPaged(ctx, senderFP, offset, botsPerPage)
	if err != nil {
		return nil, err
	}
	if total == 0 {
		return &NovaFatherOutput{
			Reply: "У вас пока нет ботов.",
			InlineButtons: []InlineButton{
				{Text: "Создать бота", Callback: "/newbot"},
			},
		}, nil
	}

	var sb strings.Builder
	sb.WriteString(fmt.Sprintf("Ваши боты (%d–%d из %d):\n\n", offset+1, offset+len(bots), total))
	for _, b := range bots {
		status := "активен"
		if !b.Active {
			status = "отключён"
		}
		sb.WriteString(fmt.Sprintf("• %s (@%s) — %s\n", b.DisplayName, b.BotID, status))
	}

	var buttons []InlineButton
	if page > 0 {
		buttons = append(buttons, InlineButton{Text: "← Назад", Callback: fmt.Sprintf("mybots_page:%d", page-1)})
	}
	if offset+botsPerPage < total {
		buttons = append(buttons, InlineButton{Text: "Вперёд →", Callback: fmt.Sprintf("mybots_page:%d", page+1)})
	}
	return &NovaFatherOutput{Reply: sb.String(), InlineButtons: buttons}, nil
}

func (nf *NovaFather) handleHelp() *NovaFatherOutput {
	return &NovaFatherOutput{
		Reply: "Доступные команды:\n\n/newbot — Создать нового бота\n/mybots — Список ваших ботов\n/help — Эта справка",
		InlineButtons: []InlineButton{
			{Text: "Создать бота", Callback: "/newbot"},
			{Text: "Мои боты", Callback: "/mybots"},
		},
	}
}

func (nf *NovaFather) handleUnknown() *NovaFatherOutput {
	return &NovaFatherOutput{
		Reply: "Неизвестная команда. Используйте /help для списка доступных команд.",
	}
}

func (nf *NovaFather) handleStatefulInput(ctx context.Context, senderFP, input string) (*NovaFatherOutput, error) {
	state := nf.getState(ctx, senderFP)
	if state == nil {
		return nf.handleUnknown(), nil
	}

	switch state.Step {
	case "awaiting_name":
		name := strings.TrimSpace(input)
		if len(name) < 2 || len(name) > 64 {
			return &NovaFatherOutput{
				Reply: "Имя должно быть от 2 до 64 символов.\nВведите имя бота:",
			}, nil
		}
		nf.setState(ctx, senderFP, "awaiting_username", name, "")
		return &NovaFatherOutput{
			Reply: fmt.Sprintf("Имя: %s\n\nВведите юзернейм бота (латиница, цифры, _).\nСуффикс _bot будет добавлен автоматически.\n\nНапример: weather → @weather_bot", name),
		}, nil

	case "awaiting_username":
		return nf.handleUsername(ctx, senderFP, state.DisplayName, input)
	}

	nf.clearState(ctx, senderFP)
	return nf.handleUnknown(), nil
}

func (nf *NovaFather) handleUsername(ctx context.Context, senderFP, displayName, input string) (*NovaFatherOutput, error) {
	raw := strings.TrimSpace(strings.ToLower(input))
	raw = strings.TrimPrefix(raw, "@")
	raw = strings.TrimSuffix(raw, botSuffix)

	if !usernameRe.MatchString(raw) {
		return &NovaFatherOutput{
			Reply: "Юзернейм может содержать только латиницу (a-z), цифры и _.\nДолжен начинаться с буквы, от 2 до 31 символа.\n\nПопробуйте снова:",
		}, nil
	}

	botID := raw + botSuffix

	if _, err := nf.bots.GetByID(ctx, botID); err == nil {
		return &NovaFatherOutput{
			Reply: fmt.Sprintf("Юзернейм @%s уже занят.\nВведите другой:", botID),
		}, nil
	}

	out, err := nf.register.Execute(ctx, RegisterBotInput{
		OwnerID:     senderFP,
		DisplayName: displayName,
		BotID:       botID,
	})
	if err != nil {
		nf.clearState(ctx, senderFP)
		return nil, err
	}

	nf.clearState(ctx, senderFP)

	slog.Info("bot created via novafather",
		"bot_id", out.Bot.BotID,
		"owner", senderFP[:min(8, len(senderFP))],
	)

	return &NovaFatherOutput{
		Reply: fmt.Sprintf(
			"Бот создан!\n\nИмя: %s\nЮзернейм: @%s\n\nТокен (сохраните, показывается один раз):\n%s",
			out.Bot.DisplayName, out.Bot.BotID, out.BotToken,
		),
		InlineButtons: []InlineButton{
			{Text: "Мои боты", Callback: "/mybots"},
		},
	}, nil
}

func (nf *NovaFather) stateKey(senderFP string) string {
	return statePrefix + senderFP
}

func (nf *NovaFather) setState(ctx context.Context, senderFP, step, name, extra string) {
	val := step + "|" + name + "|" + extra
	nf.rdb.Set(ctx, nf.stateKey(senderFP), val, stateTTL)
}

func (nf *NovaFather) getState(ctx context.Context, senderFP string) *nfState {
	val, err := nf.rdb.Get(ctx, nf.stateKey(senderFP)).Result()
	if err != nil {
		return nil
	}
	parts := strings.SplitN(val, "|", 3)
	if len(parts) != 3 {
		return nil
	}
	return &nfState{Step: parts[0], DisplayName: parts[1], Extra: parts[2]}
}

func (nf *NovaFather) clearState(ctx context.Context, senderFP string) {
	nf.rdb.Del(ctx, nf.stateKey(senderFP))
}
