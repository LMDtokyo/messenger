package repository

import (
	"context"
	"net/url"
	"time"

	"github.com/minio/minio-go/v7"
)

type MinIOObjectStore struct {
	client    *minio.Client
	publicURL *url.URL
}

func NewMinIOObjectStore(client *minio.Client, publicURL string) *MinIOObjectStore {
	s := &MinIOObjectStore{client: client}
	if publicURL != "" {
		if u, err := url.Parse(publicURL); err == nil {
			s.publicURL = u
		}
	}
	return s
}

func (s *MinIOObjectStore) rewrite(u *url.URL) *url.URL {
	if s.publicURL == nil {
		return u
	}
	u.Scheme = s.publicURL.Scheme
	u.Host = s.publicURL.Host
	u.Path = s.publicURL.Path + u.Path
	return u
}

func (s *MinIOObjectStore) PresignedPut(ctx context.Context, bucket, key, contentType string, ttl time.Duration) (*url.URL, error) {
	u, err := s.client.PresignedPutObject(ctx, bucket, key, ttl)
	if err != nil {
		return nil, err
	}
	return s.rewrite(u), nil
}

func (s *MinIOObjectStore) PresignedGet(ctx context.Context, bucket, key string, ttl time.Duration) (*url.URL, error) {
	reqParams := make(url.Values)
	u, err := s.client.PresignedGetObject(ctx, bucket, key, ttl, reqParams)
	if err != nil {
		return nil, err
	}
	return s.rewrite(u), nil
}

func (s *MinIOObjectStore) Stat(ctx context.Context, bucket, key string) (int64, error) {
	info, err := s.client.StatObject(ctx, bucket, key, minio.StatObjectOptions{})
	if err != nil {
		return 0, err
	}
	return info.Size, nil
}

func (s *MinIOObjectStore) Remove(ctx context.Context, bucket, key string) error {
	return s.client.RemoveObject(ctx, bucket, key, minio.RemoveObjectOptions{})
}
