package apigateway

import (
	"crypto/ed25519"
	"net/http"
	"os"
	"strings"

	"github.com/golang-jwt/jwt/v5"
)

func loadJWTPublicKey() (ed25519.PublicKey, error) {
	path := os.Getenv("JWT_PRIVATE_KEY_PATH")
	if path == "" {
		path = "jwt_private.pem"
	}
	pem, err := os.ReadFile(path)
	if err != nil {
		return nil, err
	}
	priv, err := jwt.ParseEdPrivateKeyFromPEM(pem)
	if err != nil {
		return nil, err
	}
	return priv.(ed25519.PrivateKey).Public().(ed25519.PublicKey), nil
}

func (g *Gateway) requireAuth(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if g.jwtPubKey == nil {
			writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "service not ready"})
			return
		}

		auth := r.Header.Get("Authorization")
		if auth == "" || !strings.HasPrefix(auth, "Bearer ") {
			if c, err := r.Cookie("nova-session"); err == nil && c.Value != "" {
				auth = "Bearer " + c.Value
				r.Header.Set("Authorization", auth)
			}
		}
		if auth == "" || !strings.HasPrefix(auth, "Bearer ") {
			writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "authorization required"})
			return
		}

		tokenStr := strings.TrimPrefix(auth, "Bearer ")
		token, err := jwt.Parse(tokenStr, func(t *jwt.Token) (any, error) {
			if _, ok := t.Method.(*jwt.SigningMethodEd25519); !ok {
				return nil, jwt.ErrSignatureInvalid
			}
			return g.jwtPubKey, nil
		})
		if err != nil || !token.Valid {
			writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "invalid or expired token"})
			return
		}

		next(w, r)
	}
}
