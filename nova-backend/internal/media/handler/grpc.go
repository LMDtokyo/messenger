package handler

import (
	"context"

	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"

	pb "github.com/novamsg/backend/api/proto/media"
	"github.com/novamsg/backend/internal/media/domain"
	"github.com/novamsg/backend/internal/media/usecase"
)

type MediaGRPCHandler struct {
	pb.UnimplementedMediaServiceServer
	requestUpload   *usecase.RequestUpload
	confirmUpload   *usecase.ConfirmUpload
	requestDownload *usecase.RequestDownload
	deleteMedia     *usecase.DeleteMedia
	avatarUpload    *usecase.RequestAvatarUpload
	quotas          domain.QuotaRepository
}

func NewMediaGRPCHandler(
	ru *usecase.RequestUpload,
	cu *usecase.ConfirmUpload,
	rd *usecase.RequestDownload,
	dm *usecase.DeleteMedia,
	q domain.QuotaRepository,
	au *usecase.RequestAvatarUpload,
) *MediaGRPCHandler {
	return &MediaGRPCHandler{
		requestUpload:   ru,
		confirmUpload:   cu,
		requestDownload: rd,
		deleteMedia:     dm,
		avatarUpload:    au,
		quotas:          q,
	}
}

func (h *MediaGRPCHandler) RequestUpload(ctx context.Context, req *pb.RequestUploadReq) (*pb.RequestUploadResp, error) {
	out, err := h.requestUpload.Execute(ctx, usecase.RequestUploadInput{
		OwnerFingerprint: req.OwnerFingerprint,
		SizeBytes:        req.SizeBytes,
		ContentType:      req.ContentType,
	})
	if err != nil {
		return nil, mapError(err)
	}

	return &pb.RequestUploadResp{
		MediaId:   out.MediaID,
		UploadUrl: out.UploadURL,
	}, nil
}

func (h *MediaGRPCHandler) ConfirmUpload(ctx context.Context, req *pb.ConfirmUploadReq) (*pb.ConfirmUploadResp, error) {
	file, err := h.confirmUpload.Execute(ctx, usecase.ConfirmUploadInput{
		MediaID:          req.MediaId,
		OwnerFingerprint: req.OwnerFingerprint,
		EncryptedHash:    req.EncryptedHash,
	})
	if err != nil {
		return nil, mapError(err)
	}

	return &pb.ConfirmUploadResp{
		File: toProtoFile(file),
	}, nil
}

func (h *MediaGRPCHandler) RequestDownload(ctx context.Context, req *pb.RequestDownloadReq) (*pb.RequestDownloadResp, error) {
	out, err := h.requestDownload.Execute(ctx, usecase.RequestDownloadInput{
		MediaID: req.MediaId,
	})
	if err != nil {
		return nil, mapError(err)
	}

	return &pb.RequestDownloadResp{
		DownloadUrl: out.DownloadURL,
	}, nil
}

func (h *MediaGRPCHandler) DeleteMedia(ctx context.Context, req *pb.DeleteMediaReq) (*pb.DeleteMediaResp, error) {
	err := h.deleteMedia.Execute(ctx, usecase.DeleteMediaInput{
		MediaID:          req.MediaId,
		OwnerFingerprint: req.OwnerFingerprint,
	})
	if err != nil {
		return nil, mapError(err)
	}

	return &pb.DeleteMediaResp{}, nil
}

func (h *MediaGRPCHandler) GetQuota(ctx context.Context, req *pb.GetQuotaReq) (*pb.GetQuotaResp, error) {
	if req.OwnerFingerprint == "" {
		return nil, status.Error(codes.InvalidArgument, "owner_fingerprint is required")
	}

	quota, err := h.quotas.Get(ctx, req.OwnerFingerprint)
	if err != nil {
		return nil, status.Error(codes.Internal, "internal error")
	}

	return &pb.GetQuotaResp{
		Quota: &pb.QuotaInfo{
			UsedBytes: quota.UsedBytes,
			MaxBytes:  quota.MaxBytes,
		},
	}, nil
}

func (h *MediaGRPCHandler) RequestAvatarUpload(ctx context.Context, req *pb.RequestAvatarUploadReq) (*pb.RequestAvatarUploadResp, error) {
	out, err := h.avatarUpload.Execute(ctx, usecase.RequestAvatarUploadInput{
		Fingerprint: req.Fingerprint,
		ContentType: req.ContentType,
	})
	if err != nil {
		return nil, mapError(err)
	}

	return &pb.RequestAvatarUploadResp{
		UploadUrl: out.UploadURL,
	}, nil
}

func toProtoFile(f *domain.MediaFile) *pb.MediaFile {
	return &pb.MediaFile{
		MediaId:          f.MediaID,
		OwnerFingerprint: f.OwnerFingerprint,
		EncryptedHash:    f.EncryptedHash,
		SizeBytes:        f.SizeBytes,
		ContentType:      f.ContentType,
		Status:           pb.MediaStatus(f.Status),
		CreatedAt:        f.CreatedAt.Unix(),
	}
}

func mapError(err error) error {
	switch err {
	case domain.ErrMissingMediaID, domain.ErrMissingOwner, domain.ErrInvalidSize:
		return status.Error(codes.InvalidArgument, err.Error())
	case domain.ErrMediaNotFound:
		return status.Error(codes.NotFound, err.Error())
	case domain.ErrNotOwner:
		return status.Error(codes.PermissionDenied, err.Error())
	case domain.ErrQuotaExceeded:
		return status.Error(codes.ResourceExhausted, err.Error())
	case domain.ErrAlreadyConfirmed:
		return status.Error(codes.AlreadyExists, err.Error())
	case domain.ErrNotConfirmed:
		return status.Error(codes.FailedPrecondition, err.Error())
	default:
		return status.Error(codes.Internal, "internal error")
	}
}
