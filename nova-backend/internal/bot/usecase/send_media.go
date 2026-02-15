package usecase

import (
	"context"
	"crypto/sha256"

	mediapb "github.com/novamsg/backend/api/proto/media"
	"github.com/novamsg/backend/internal/bot/domain"
)

type SendMedia struct {
	bots  domain.BotRepository
	convs domain.ConversationRepository
	media mediapb.MediaServiceClient
}

func NewSendMedia(
	bots domain.BotRepository,
	convs domain.ConversationRepository,
	media mediapb.MediaServiceClient,
) *SendMedia {
	return &SendMedia{bots: bots, convs: convs, media: media}
}

type SendMediaInput struct {
	BotToken             string
	RecipientFingerprint string
	SizeBytes            int64
	ContentType          string
	Caption              string
}

type SendMediaOutput struct {
	MediaID   string
	UploadURL string
}

func (uc *SendMedia) Execute(ctx context.Context, in SendMediaInput) (*SendMediaOutput, error) {
	if in.BotToken == "" {
		return nil, ErrEmptyToken
	}
	if in.RecipientFingerprint == "" {
		return nil, ErrEmptyRecipient
	}
	if in.SizeBytes <= 0 {
		return nil, ErrInvalidSize
	}

	hash := sha256.Sum256([]byte(in.BotToken))
	bot, err := uc.bots.GetByTokenHash(ctx, hash[:])
	if err != nil {
		return nil, err
	}
	if !bot.Active {
		return nil, domain.ErrBotInactive
	}

	exists, err := uc.convs.Exists(ctx, bot.BotID, in.RecipientFingerprint)
	if err != nil {
		return nil, err
	}
	if !exists {
		return nil, domain.ErrNotConversation
	}

	resp, err := uc.media.RequestUpload(ctx, &mediapb.RequestUploadReq{
		OwnerFingerprint: bot.BotID,
		SizeBytes:        in.SizeBytes,
		ContentType:      in.ContentType,
	})
	if err != nil {
		return nil, err
	}

	return &SendMediaOutput{
		MediaID:   resp.MediaId,
		UploadURL: resp.UploadUrl,
	}, nil
}
