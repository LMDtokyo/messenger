package usecase

import (
	"context"
	"crypto/sha256"
	"time"

	"github.com/google/uuid"

	mediapb "github.com/novamsg/backend/api/proto/media"
	"github.com/novamsg/backend/internal/bot/domain"
)

type ConfirmMedia struct {
	bots  domain.BotRepository
	media mediapb.MediaServiceClient
}

func NewConfirmMedia(
	bots domain.BotRepository,
	media mediapb.MediaServiceClient,
) *ConfirmMedia {
	return &ConfirmMedia{bots: bots, media: media}
}

type ConfirmMediaInput struct {
	BotToken string
	MediaID  string
}

type ConfirmMediaOutput struct {
	MessageID   string
	Timestamp   time.Time
	DownloadURL string
}

func (uc *ConfirmMedia) Execute(ctx context.Context, in ConfirmMediaInput) (*ConfirmMediaOutput, error) {
	if in.BotToken == "" {
		return nil, ErrEmptyToken
	}
	if in.MediaID == "" {
		return nil, ErrEmptyMediaID
	}

	hash := sha256.Sum256([]byte(in.BotToken))
	bot, err := uc.bots.GetByTokenHash(ctx, hash[:])
	if err != nil {
		return nil, err
	}
	if !bot.Active {
		return nil, domain.ErrBotInactive
	}

	_, err = uc.media.ConfirmUpload(ctx, &mediapb.ConfirmUploadReq{
		MediaId:          in.MediaID,
		OwnerFingerprint: bot.BotID,
	})
	if err != nil {
		return nil, err
	}

	dlResp, err := uc.media.RequestDownload(ctx, &mediapb.RequestDownloadReq{
		MediaId: in.MediaID,
	})
	if err != nil {
		return nil, err
	}

	return &ConfirmMediaOutput{
		MessageID:   uuid.NewString(),
		Timestamp:   time.Now(),
		DownloadURL: dlResp.DownloadUrl,
	}, nil
}
