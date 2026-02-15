package handler

import (
	"context"

	pb "github.com/novamsg/backend/api/proto/bot"
	"github.com/novamsg/backend/internal/bot/usecase"
	"github.com/novamsg/backend/pkg/jwtutil"
)

type BotGRPCHandler struct {
	pb.UnimplementedBotServiceServer
	jwt               *jwtutil.JWTValidator
	registerBot       *usecase.RegisterBot
	getBot            *usecase.GetBot
	listBots          *usecase.ListBots
	revokeBot         *usecase.RevokeBot
	sendBotMessage    *usecase.SendBotMessage
	startConversation *usecase.StartConversation
	getUpdates        *usecase.GetUpdates
	setWebhook        *usecase.SetWebhook
	sendUserToBot     *usecase.SendUserToBot
	sendCallback      *usecase.SendCallback
	sendMedia         *usecase.SendMedia
	confirmMedia      *usecase.ConfirmMedia
	setCommands       *usecase.SetCommands
	getCommands       *usecase.GetCommands
}

func NewBotGRPCHandler(
	jwt *jwtutil.JWTValidator,
	reg *usecase.RegisterBot,
	get *usecase.GetBot,
	list *usecase.ListBots,
	revoke *usecase.RevokeBot,
	send *usecase.SendBotMessage,
	start *usecase.StartConversation,
	getUpd *usecase.GetUpdates,
	setWh *usecase.SetWebhook,
	sendU2B *usecase.SendUserToBot,
	sendCb *usecase.SendCallback,
	sendM *usecase.SendMedia,
	confM *usecase.ConfirmMedia,
	setCmds *usecase.SetCommands,
	getCmds *usecase.GetCommands,
) *BotGRPCHandler {
	return &BotGRPCHandler{
		jwt:               jwt,
		registerBot:       reg,
		getBot:            get,
		listBots:          list,
		revokeBot:         revoke,
		sendBotMessage:    send,
		startConversation: start,
		getUpdates:        getUpd,
		setWebhook:        setWh,
		sendUserToBot:     sendU2B,
		sendCallback:      sendCb,
		sendMedia:         sendM,
		confirmMedia:      confM,
		setCommands:       setCmds,
		getCommands:       getCmds,
	}
}

func (h *BotGRPCHandler) authenticate(ctx context.Context) (string, error) {
	userID, _, err := jwtutil.Authenticate(ctx, h.jwt, nil)
	return userID, err
}

func (h *BotGRPCHandler) RegisterBot(ctx context.Context, req *pb.RegisterBotRequest) (*pb.RegisterBotResponse, error) {
	ownerID, err := h.authenticate(ctx)
	if err != nil {
		return nil, err
	}

	out, err := h.registerBot.Execute(ctx, usecase.RegisterBotInput{
		OwnerID:     ownerID,
		DisplayName: req.DisplayName,
		Description: req.Description,
	})
	if err != nil {
		return nil, mapError(err)
	}

	return &pb.RegisterBotResponse{
		Bot:      toBotInfo(out.Bot),
		BotToken: out.BotToken,
	}, nil
}

func (h *BotGRPCHandler) GetBot(ctx context.Context, req *pb.GetBotRequest) (*pb.GetBotResponse, error) {
	bot, err := h.getBot.Execute(ctx, req.BotId)
	if err != nil {
		return nil, mapError(err)
	}
	return &pb.GetBotResponse{Bot: toBotInfo(bot)}, nil
}

func (h *BotGRPCHandler) ListBots(ctx context.Context, req *pb.ListBotsRequest) (*pb.ListBotsResponse, error) {
	ownerID, err := h.authenticate(ctx)
	if err != nil {
		return nil, err
	}

	out, err := h.listBots.Execute(ctx, ownerID, int(req.Offset), int(req.Limit))
	if err != nil {
		return nil, mapError(err)
	}

	infos := make([]*pb.BotInfo, len(out.Bots))
	for i, b := range out.Bots {
		infos[i] = toBotInfo(b)
	}
	return &pb.ListBotsResponse{Bots: infos, Total: int32(out.Total)}, nil
}

func (h *BotGRPCHandler) RevokeBot(ctx context.Context, req *pb.RevokeBotRequest) (*pb.RevokeBotResponse, error) {
	ownerID, err := h.authenticate(ctx)
	if err != nil {
		return nil, err
	}

	err = h.revokeBot.Execute(ctx, usecase.RevokeBotInput{
		OwnerID: ownerID,
		BotID:   req.BotId,
	})
	if err != nil {
		return nil, mapError(err)
	}
	return &pb.RevokeBotResponse{}, nil
}

func (h *BotGRPCHandler) SendBotMessage(ctx context.Context, req *pb.SendBotMessageRequest) (*pb.SendBotMessageResponse, error) {
	out, err := h.sendBotMessage.Execute(ctx, usecase.SendBotMessageInput{
		BotToken:             req.BotToken,
		RecipientFingerprint: req.RecipientFingerprint,
		Content:              req.Content,
		ContentType:          req.ContentType,
	})
	if err != nil {
		return nil, mapError(err)
	}

	return &pb.SendBotMessageResponse{
		MessageId: out.MessageID,
		Timestamp: out.Timestamp.Unix(),
	}, nil
}

func (h *BotGRPCHandler) StartConversation(ctx context.Context, req *pb.StartConversationRequest) (*pb.StartConversationResponse, error) {
	userID, err := h.authenticate(ctx)
	if err != nil {
		return nil, err
	}

	err = h.startConversation.Execute(ctx, usecase.StartConversationInput{
		UserFingerprint: userID,
		BotID:           req.BotId,
	})
	if err != nil {
		return nil, mapError(err)
	}
	return &pb.StartConversationResponse{}, nil
}

func (h *BotGRPCHandler) GetUpdates(ctx context.Context, req *pb.GetUpdatesRequest) (*pb.GetUpdatesResponse, error) {
	updates, err := h.getUpdates.Execute(ctx, usecase.GetUpdatesInput{
		BotToken: req.BotToken,
		Offset:   req.Offset,
		Limit:    int(req.Limit),
		Timeout:  int(req.Timeout),
	})
	if err != nil {
		return nil, mapError(err)
	}

	msgs := make([]*pb.BotUpdateMsg, len(updates))
	for i, u := range updates {
		ut := pb.UpdateType_MESSAGE
		if u.Type == "callback" {
			ut = pb.UpdateType_CALLBACK
		}
		msgs[i] = &pb.BotUpdateMsg{
			UpdateId:          u.UpdateID,
			SenderFingerprint: u.SenderFP,
			Content:           u.Content,
			Timestamp:         u.CreatedAt.Unix(),
			Type:              ut,
			CallbackData:      u.CallbackData,
			MessageId:         u.MessageID,
		}
	}
	return &pb.GetUpdatesResponse{Updates: msgs}, nil
}

func (h *BotGRPCHandler) SetWebhook(ctx context.Context, req *pb.SetWebhookRequest) (*pb.SetWebhookResponse, error) {
	out, err := h.setWebhook.Execute(ctx, usecase.SetWebhookInput{
		BotToken: req.BotToken,
		URL:      req.Url,
		Secret:   req.Secret,
	})
	if err != nil {
		return nil, mapError(err)
	}
	resp := &pb.SetWebhookResponse{}
	if out != nil {
		resp.Secret = out.Secret
	}
	return resp, nil
}

func (h *BotGRPCHandler) SendUserToBot(ctx context.Context, req *pb.SendUserToBotRequest) (*pb.SendUserToBotResponse, error) {
	userID, err := h.authenticate(ctx)
	if err != nil {
		return nil, err
	}

	out, err := h.sendUserToBot.Execute(ctx, usecase.SendUserToBotInput{
		SenderFingerprint: userID,
		BotID:             req.BotId,
		Content:           req.Content,
	})
	if err != nil {
		return nil, mapError(err)
	}

	resp := &pb.SendUserToBotResponse{
		MessageId: out.MessageID,
		Timestamp: out.Timestamp.Unix(),
	}
	if out.BotReply != nil {
		buttons := make([]*pb.InlineButton, len(out.BotReply.InlineButtons))
		for i, b := range out.BotReply.InlineButtons {
			buttons[i] = &pb.InlineButton{Text: b.Text, CallbackData: b.Callback}
		}
		resp.BotReply = &pb.BotReply{
			Content:       out.BotReply.Reply,
			InlineButtons: buttons,
		}
	}
	return resp, nil
}

func (h *BotGRPCHandler) SendCallback(ctx context.Context, req *pb.SendCallbackRequest) (*pb.SendCallbackResponse, error) {
	userID, err := h.authenticate(ctx)
	if err != nil {
		return nil, err
	}

	out, err := h.sendCallback.Execute(ctx, usecase.SendCallbackInput{
		SenderFingerprint: userID,
		BotID:             req.BotId,
		MessageID:         req.MessageId,
		CallbackData:      req.CallbackData,
	})
	if err != nil {
		return nil, mapError(err)
	}

	return &pb.SendCallbackResponse{
		CallbackId: out.CallbackID,
		Timestamp:  out.Timestamp.Unix(),
	}, nil
}

func (h *BotGRPCHandler) SendMedia(ctx context.Context, req *pb.SendMediaRequest) (*pb.SendMediaResponse, error) {
	out, err := h.sendMedia.Execute(ctx, usecase.SendMediaInput{
		BotToken:             req.BotToken,
		RecipientFingerprint: req.RecipientFingerprint,
		SizeBytes:            req.SizeBytes,
		ContentType:          req.ContentType,
		Caption:              req.Caption,
	})
	if err != nil {
		return nil, mapError(err)
	}

	return &pb.SendMediaResponse{
		MediaId:   out.MediaID,
		UploadUrl: out.UploadURL,
	}, nil
}

func (h *BotGRPCHandler) ConfirmMedia(ctx context.Context, req *pb.ConfirmMediaRequest) (*pb.ConfirmMediaResponse, error) {
	out, err := h.confirmMedia.Execute(ctx, usecase.ConfirmMediaInput{
		BotToken: req.BotToken,
		MediaID:  req.MediaId,
	})
	if err != nil {
		return nil, mapError(err)
	}

	return &pb.ConfirmMediaResponse{
		MessageId:   out.MessageID,
		Timestamp:   out.Timestamp.Unix(),
		DownloadUrl: out.DownloadURL,
	}, nil
}

func (h *BotGRPCHandler) SetMyCommands(ctx context.Context, req *pb.SetMyCommandsRequest) (*pb.SetMyCommandsResponse, error) {
	cmds := make([]usecase.CommandEntry, len(req.Commands))
	for i, c := range req.Commands {
		cmds[i] = usecase.CommandEntry{Command: c.Command, Description: c.Description}
	}

	err := h.setCommands.Execute(ctx, usecase.SetCommandsInput{
		BotToken: req.BotToken,
		Commands: cmds,
	})
	if err != nil {
		return nil, mapError(err)
	}
	return &pb.SetMyCommandsResponse{}, nil
}

func (h *BotGRPCHandler) GetMyCommands(ctx context.Context, req *pb.GetMyCommandsRequest) (*pb.GetMyCommandsResponse, error) {
	cmds, err := h.getCommands.Execute(ctx, req.BotId)
	if err != nil {
		return nil, mapError(err)
	}

	result := make([]*pb.BotCommand, len(cmds))
	for i, c := range cmds {
		result[i] = &pb.BotCommand{Command: c.Command, Description: c.Description}
	}
	return &pb.GetMyCommandsResponse{Commands: result}, nil
}
