package handler

import (
	"context"

	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"

	pb "github.com/novamsg/backend/api/proto/user"
	"github.com/novamsg/backend/internal/user/domain"
	"github.com/novamsg/backend/internal/user/usecase"
	"github.com/novamsg/backend/pkg/jwtutil"
)

type UserGRPCHandler struct {
	pb.UnimplementedUserServiceServer
	jwt           *jwtutil.JWTValidator
	addContact    *usecase.AddContact
	removeContact *usecase.RemoveContact
	getContacts   *usecase.GetContacts
	updateContact *usecase.UpdateContact
	syncContacts  *usecase.SyncContacts
	saveSettings  *usecase.SaveSettings
	loadSettings  *usecase.LoadSettings
}

func NewUserGRPCHandler(
	jwt *jwtutil.JWTValidator,
	ac *usecase.AddContact,
	rc *usecase.RemoveContact,
	gc *usecase.GetContacts,
	uc *usecase.UpdateContact,
	sc *usecase.SyncContacts,
	ss *usecase.SaveSettings,
	ls *usecase.LoadSettings,
) *UserGRPCHandler {
	return &UserGRPCHandler{
		jwt:           jwt,
		addContact:    ac,
		removeContact: rc,
		getContacts:   gc,
		updateContact: uc,
		syncContacts:  sc,
		saveSettings:  ss,
		loadSettings:  ls,
	}
}

func (h *UserGRPCHandler) authenticate(ctx context.Context) (string, error) {
	userID, _, err := jwtutil.Authenticate(ctx, h.jwt, nil)
	return userID, err
}

func (h *UserGRPCHandler) AddContact(ctx context.Context, req *pb.AddContactRequest) (*pb.AddContactResponse, error) {
	userID, err := h.authenticate(ctx)
	if err != nil {
		return nil, err
	}

	if req.Contact == nil {
		return nil, status.Error(codes.InvalidArgument, "contact is required")
	}

	err = h.addContact.Execute(ctx, usecase.AddContactInput{
		OwnerID:     userID,
		Fingerprint: req.Contact.Fingerprint,
		DisplayName: req.Contact.DisplayName,
		PublicKey:   req.Contact.PublicKey,
		AvatarURL:   req.Contact.AvatarUrl,
		Verified:    req.Contact.Verified,
	})
	if err != nil {
		return nil, mapError(err)
	}

	return &pb.AddContactResponse{}, nil
}

func (h *UserGRPCHandler) RemoveContact(ctx context.Context, req *pb.RemoveContactRequest) (*pb.RemoveContactResponse, error) {
	userID, err := h.authenticate(ctx)
	if err != nil {
		return nil, err
	}

	err = h.removeContact.Execute(ctx, usecase.RemoveContactInput{
		OwnerID:     userID,
		Fingerprint: req.Fingerprint,
	})
	if err != nil {
		return nil, mapError(err)
	}

	return &pb.RemoveContactResponse{}, nil
}

func (h *UserGRPCHandler) GetContacts(ctx context.Context, req *pb.GetContactsRequest) (*pb.GetContactsResponse, error) {
	userID, err := h.authenticate(ctx)
	if err != nil {
		return nil, err
	}

	contacts, err := h.getContacts.Execute(ctx, userID)
	if err != nil {
		return nil, mapError(err)
	}

	return &pb.GetContactsResponse{Contacts: toProtoContacts(contacts)}, nil
}

func (h *UserGRPCHandler) UpdateContact(ctx context.Context, req *pb.UpdateContactRequest) (*pb.UpdateContactResponse, error) {
	userID, err := h.authenticate(ctx)
	if err != nil {
		return nil, err
	}

	if req.Contact == nil {
		return nil, status.Error(codes.InvalidArgument, "contact is required")
	}

	err = h.updateContact.Execute(ctx, usecase.UpdateContactInput{
		OwnerID:     userID,
		Fingerprint: req.Contact.Fingerprint,
		DisplayName: req.Contact.DisplayName,
		PublicKey:   req.Contact.PublicKey,
		AvatarURL:   req.Contact.AvatarUrl,
		Verified:    req.Contact.Verified,
	})
	if err != nil {
		return nil, mapError(err)
	}

	return &pb.UpdateContactResponse{}, nil
}

func (h *UserGRPCHandler) SyncContacts(ctx context.Context, req *pb.SyncContactsRequest) (*pb.SyncContactsResponse, error) {
	userID, err := h.authenticate(ctx)
	if err != nil {
		return nil, err
	}

	for _, c := range req.Contacts {
		_ = h.addContact.Execute(ctx, usecase.AddContactInput{
			OwnerID:     userID,
			Fingerprint: c.Fingerprint,
			DisplayName: c.DisplayName,
			PublicKey:   c.PublicKey,
			AvatarURL:   c.AvatarUrl,
			Verified:    c.Verified,
		})
	}

	out, err := h.syncContacts.Execute(ctx, usecase.SyncContactsInput{
		OwnerID:       userID,
		LastSyncEpoch: req.LastSyncAt,
	})
	if err != nil {
		return nil, mapError(err)
	}

	return &pb.SyncContactsResponse{
		Contacts:            toProtoContacts(out.Updated),
		DeletedFingerprints: out.DeletedFingerprints,
		ServerTimestamp:      out.ServerTimestamp,
	}, nil
}

func (h *UserGRPCHandler) SaveSettings(ctx context.Context, req *pb.SaveSettingsRequest) (*pb.SaveSettingsResponse, error) {
	userID, err := h.authenticate(ctx)
	if err != nil {
		return nil, err
	}

	if req.Settings == nil {
		return nil, status.Error(codes.InvalidArgument, "settings is required")
	}

	s := req.Settings
	panic_ := s.Panic
	if panic_ == nil {
		panic_ = &pb.PanicConfig{}
	}

	err = h.saveSettings.Execute(ctx, usecase.SaveSettingsInput{
		UserID:                userID,
		DisplayName:           s.DisplayName,
		PrivacyOverlayEnabled: s.PrivacyOverlayEnabled,
		PanicHotkey:           panic_.Hotkey,
		PanicCleanMessages:    panic_.CleanMessages,
		PanicCleanKeys:        panic_.CleanKeys,
		PanicCleanMedia:       panic_.CleanMedia,
		OhttpRelay:            s.OhttpRelay,
		CacheRetentionDays:    int(s.CacheRetentionDays),
		StatusEmoji:           s.StatusEmoji,
		StatusText:            s.StatusText,
		NotificationsEnabled:  s.NotificationsEnabled,
		NotificationSound:     s.NotificationSound,
		NotifyDMs:             s.NotifyDms,
		NotifyGroups:          s.NotifyGroups,
		AnonymousPush:         s.AnonymousPush,
		HidePreview:           s.HidePreview,
		AutoCleanupEnabled:    s.AutoCleanupEnabled,
		AutoCleanupDays:       int(s.AutoCleanupDays),
		AutoDestructDays:      int(s.AutoDestructDays),
		ThemeID:               s.ThemeId,
		AccentColor:           s.AccentColor,
		BorderRadius:          int(s.BorderRadius),
		BubbleStyle:           s.BubbleStyle,
		ChatBgType:            s.ChatBgType,
		ChatBgValue:           s.ChatBgValue,
		FractalVariant:        int(s.FractalVariant),
	})
	if err != nil {
		return nil, mapError(err)
	}

	return &pb.SaveSettingsResponse{}, nil
}

func (h *UserGRPCHandler) LoadSettings(ctx context.Context, req *pb.LoadSettingsRequest) (*pb.LoadSettingsResponse, error) {
	userID, err := h.authenticate(ctx)
	if err != nil {
		return nil, err
	}

	s, err := h.loadSettings.Execute(ctx, userID)
	if err != nil {
		return nil, mapError(err)
	}

	return &pb.LoadSettingsResponse{
		Settings: toProtoSettings(s),
	}, nil
}

func toProtoContacts(contacts []*domain.Contact) []*pb.ContactEntry {
	entries := make([]*pb.ContactEntry, len(contacts))
	for i, c := range contacts {
		entries[i] = &pb.ContactEntry{
			Fingerprint: c.Fingerprint,
			DisplayName: c.DisplayName,
			PublicKey:   c.PublicKey,
			AvatarUrl:   c.AvatarURL,
			AddedAt:     c.AddedAt.Unix(),
			Verified:    c.Verified,
		}
	}
	return entries
}

func toProtoSettings(s *domain.Settings) *pb.UserSettings {
	return &pb.UserSettings{
		DisplayName:           s.DisplayName,
		PrivacyOverlayEnabled: s.PrivacyOverlayEnabled,
		Panic: &pb.PanicConfig{
			Hotkey:        s.PanicHotkey,
			CleanMessages: s.PanicCleanMessages,
			CleanKeys:     s.PanicCleanKeys,
			CleanMedia:    s.PanicCleanMedia,
		},
		OhttpRelay:           s.OhttpRelay,
		CacheRetentionDays:   int32(s.CacheRetentionDays),
		StatusEmoji:          s.StatusEmoji,
		StatusText:           s.StatusText,
		NotificationsEnabled: s.NotificationsEnabled,
		NotificationSound:    s.NotificationSound,
		NotifyDms:            s.NotifyDMs,
		NotifyGroups:         s.NotifyGroups,
		AnonymousPush:        s.AnonymousPush,
		HidePreview:          s.HidePreview,
		AutoCleanupEnabled:   s.AutoCleanupEnabled,
		AutoCleanupDays:      int32(s.AutoCleanupDays),
		AutoDestructDays:     int32(s.AutoDestructDays),
		ThemeId:              s.ThemeID,
		AccentColor:          s.AccentColor,
		BorderRadius:         int32(s.BorderRadius),
		BubbleStyle:          s.BubbleStyle,
		ChatBgType:           s.ChatBgType,
		ChatBgValue:          s.ChatBgValue,
		FractalVariant:       int32(s.FractalVariant),
	}
}

func mapError(err error) error {
	switch err {
	case usecase.ErrEmptyFingerprint, usecase.ErrSelfContact:
		return status.Error(codes.InvalidArgument, err.Error())
	default:
		return status.Error(codes.Internal, "internal error")
	}
}
