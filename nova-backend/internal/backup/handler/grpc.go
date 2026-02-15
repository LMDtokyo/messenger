package handler

import (
	"context"

	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/status"

	pb "github.com/novamsg/backend/api/proto/backup"
	"github.com/novamsg/backend/internal/backup/domain"
	"github.com/novamsg/backend/internal/backup/usecase"
)

type BackupGRPCHandler struct {
	pb.UnimplementedBackupServiceServer
	requestUpload   *usecase.RequestUpload
	confirmUpload   *usecase.ConfirmUpload
	getLatest       *usecase.GetLatest
	requestDownload *usecase.RequestDownload
	repo            domain.BackupRepository
	store           interface{ Remove(ctx context.Context, bucket, key string) error }
}

func NewBackupGRPCHandler(
	ru *usecase.RequestUpload,
	cu *usecase.ConfirmUpload,
	gl *usecase.GetLatest,
	rd *usecase.RequestDownload,
	repo domain.BackupRepository,
	store interface{ Remove(ctx context.Context, bucket, key string) error },
) *BackupGRPCHandler {
	return &BackupGRPCHandler{
		requestUpload:   ru,
		confirmUpload:   cu,
		getLatest:       gl,
		requestDownload: rd,
		repo:            repo,
		store:           store,
	}
}

func (h *BackupGRPCHandler) RequestUpload(ctx context.Context, req *pb.BackupUploadReq) (*pb.BackupUploadResp, error) {
	out, err := h.requestUpload.Execute(ctx, usecase.RequestUploadInput{
		OwnerFingerprint: req.OwnerFingerprint,
		SizeBytes:        req.SizeBytes,
		ChecksumSHA256:   req.ChecksumSha256,
	})
	if err != nil {
		return nil, mapError(err)
	}
	return &pb.BackupUploadResp{BackupId: out.BackupID, UploadUrl: out.UploadURL}, nil
}

func (h *BackupGRPCHandler) ConfirmUpload(ctx context.Context, req *pb.BackupConfirmReq) (*pb.BackupConfirmResp, error) {
	b, err := h.confirmUpload.Execute(ctx, usecase.ConfirmUploadInput{
		BackupID:         req.BackupId,
		OwnerFingerprint: req.OwnerFingerprint,
	})
	if err != nil {
		return nil, mapError(err)
	}
	return &pb.BackupConfirmResp{Backup: toProto(b)}, nil
}

func (h *BackupGRPCHandler) GetLatest(ctx context.Context, req *pb.GetLatestReq) (*pb.GetLatestResp, error) {
	b, err := h.getLatest.Execute(ctx, req.OwnerFingerprint)
	if err != nil {
		return nil, mapError(err)
	}
	return &pb.GetLatestResp{Backup: toProto(b)}, nil
}

func (h *BackupGRPCHandler) RequestDownload(ctx context.Context, req *pb.BackupDownloadReq) (*pb.BackupDownloadResp, error) {
	out, err := h.requestDownload.Execute(ctx, req.OwnerFingerprint)
	if err != nil {
		return nil, mapError(err)
	}
	return &pb.BackupDownloadResp{DownloadUrl: out.DownloadURL}, nil
}

func (h *BackupGRPCHandler) DeleteBackup(ctx context.Context, req *pb.DeleteBackupReq) (*pb.DeleteBackupResp, error) {
	if req.OwnerFingerprint == "" {
		return nil, status.Error(codes.InvalidArgument, domain.ErrMissingOwner.Error())
	}
	b, err := h.repo.GetLatest(ctx, req.OwnerFingerprint)
	if err != nil {
		return nil, status.Error(codes.Internal, "internal error")
	}
	if b == nil {
		return nil, status.Error(codes.NotFound, domain.ErrBackupNotFound.Error())
	}
	_ = h.store.Remove(ctx, b.Bucket, b.ObjectKey)
	if err := h.repo.Delete(ctx, req.OwnerFingerprint); err != nil {
		return nil, status.Error(codes.Internal, "internal error")
	}
	return &pb.DeleteBackupResp{}, nil
}

func toProto(b *domain.Backup) *pb.BackupInfo {
	return &pb.BackupInfo{
		BackupId:         b.BackupID,
		OwnerFingerprint: b.OwnerFingerprint,
		SizeBytes:        b.SizeBytes,
		ChecksumSha256:   b.ChecksumSHA256,
		Version:          b.Version,
		CreatedAt:        b.CreatedAt.Unix(),
	}
}

func mapError(err error) error {
	switch err {
	case domain.ErrMissingOwner, domain.ErrInvalidSize:
		return status.Error(codes.InvalidArgument, err.Error())
	case domain.ErrBackupNotFound:
		return status.Error(codes.NotFound, err.Error())
	case domain.ErrNotOwner:
		return status.Error(codes.PermissionDenied, err.Error())
	case domain.ErrTooLarge:
		return status.Error(codes.ResourceExhausted, err.Error())
	default:
		return status.Error(codes.Internal, "internal error")
	}
}
