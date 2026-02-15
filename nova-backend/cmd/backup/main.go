package main

import (
	"context"
	"net"
	"os"
	"os/signal"
	"strconv"
	"syscall"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/minio/minio-go/v7"
	"github.com/minio/minio-go/v7/pkg/credentials"
	"go.uber.org/zap"
	"google.golang.org/grpc"
	"google.golang.org/grpc/reflection"

	pb "github.com/novamsg/backend/api/proto/backup"
	"github.com/novamsg/backend/internal/backup/domain"
	"github.com/novamsg/backend/internal/backup/handler"
	"github.com/novamsg/backend/internal/backup/repository"
	"github.com/novamsg/backend/internal/backup/usecase"
	mediarepo "github.com/novamsg/backend/internal/media/repository"
	"github.com/novamsg/backend/pkg/logger"
)

func main() {
	log := logger.New("backup")
	defer log.Sync()

	ctx := context.Background()

	pool, err := pgxpool.New(ctx, envOrDefault("POSTGRES_URL", "postgres://nova:nova@localhost:5432/nova?sslmode=disable"))
	if err != nil {
		log.Fatal("failed to connect to postgres", zap.Error(err))
	}
	defer pool.Close()

	useSSL, _ := strconv.ParseBool(envOrDefault("MINIO_USE_SSL", "false"))
	minioClient, err := minio.New(envOrDefault("MINIO_ENDPOINT", "localhost:9000"), &minio.Options{
		Creds:  credentials.NewStaticV4(envOrDefault("MINIO_ACCESS_KEY", "minioadmin"), envOrDefault("MINIO_SECRET_KEY", "minioadmin"), ""),
		Secure: useSSL,
	})
	if err != nil {
		log.Fatal("failed to init minio client", zap.Error(err))
	}

	bucket := domain.Bucket
	exists, err := minioClient.BucketExists(ctx, bucket)
	if err != nil {
		log.Fatal("failed to check bucket", zap.Error(err))
	}
	if !exists {
		if err := minioClient.MakeBucket(ctx, bucket, minio.MakeBucketOptions{}); err != nil {
			log.Fatal("failed to create bucket", zap.Error(err))
		}
	}

	backupRepo := repository.NewPostgresBackupRepo(pool)
	objectStore := mediarepo.NewMinIOObjectStore(minioClient, envOrDefault("MINIO_PUBLIC_URL", ""))

	requestUploadUC := usecase.NewRequestUpload(backupRepo, objectStore)
	confirmUploadUC := usecase.NewConfirmUpload(backupRepo, objectStore)
	getLatestUC := usecase.NewGetLatest(backupRepo)
	requestDownloadUC := usecase.NewRequestDownload(backupRepo, objectStore)

	backupHandler := handler.NewBackupGRPCHandler(
		requestUploadUC, confirmUploadUC, getLatestUC, requestDownloadUC,
		backupRepo, objectStore,
	)

	port := envOrDefault("SERVICE_PORT", "9090")
	lis, err := net.Listen("tcp", ":"+port)
	if err != nil {
		log.Fatal("failed to listen", zap.Error(err))
	}

	srv := grpc.NewServer()
	pb.RegisterBackupServiceServer(srv, backupHandler)
	if os.Getenv("ENV") != "prod" {
		reflection.Register(srv)
	}

	go func() {
		sig := make(chan os.Signal, 1)
		signal.Notify(sig, syscall.SIGINT, syscall.SIGTERM)
		<-sig
		log.Info("shutting down backup service")
		srv.GracefulStop()
	}()

	log.Info("backup service started", zap.String("port", port))
	if err := srv.Serve(lis); err != nil {
		log.Fatal("grpc server error", zap.Error(err))
	}
}

func envOrDefault(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}
