package jwtutil

import (
	"context"
	"strings"

	"google.golang.org/grpc/codes"
	"google.golang.org/grpc/metadata"
	"google.golang.org/grpc/status"
)

type SessionChecker func(ctx context.Context, userID, deviceID string) (bool, error)

func Authenticate(ctx context.Context, v *JWTValidator, checkSession SessionChecker) (userID, deviceID string, err error) {
	md, ok := metadata.FromIncomingContext(ctx)
	if !ok {
		return "", "", status.Error(codes.Unauthenticated, "missing metadata")
	}

	vals := md.Get("authorization")
	if len(vals) == 0 {
		return "", "", status.Error(codes.Unauthenticated, "missing authorization")
	}

	token := strings.TrimPrefix(vals[0], "Bearer ")
	claims, err := v.Validate(token)
	if err != nil {
		return "", "", status.Error(codes.Unauthenticated, "invalid token")
	}

	sub, _ := claims.GetSubject()
	dev, _ := claims["dev"].(string)
	if sub == "" || dev == "" {
		return "", "", status.Error(codes.Unauthenticated, "invalid token claims")
	}

	if checkSession != nil {
		exists, err := checkSession(ctx, sub, dev)
		if err != nil {
			return "", "", status.Error(codes.Internal, "session check failed")
		}
		if !exists {
			return "", "", status.Error(codes.Unauthenticated, "session not found")
		}
	}

	return sub, dev, nil
}
