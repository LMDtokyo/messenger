package apigateway

import "net/http"

var stripHeaders = []string{
	"X-Real-IP",
	"X-Forwarded-For",
	"X-Forwarded-Host",
	"X-Forwarded-Proto",
	"True-Client-IP",
	"CF-Connecting-IP",
	"X-Client-IP",
	"Forwarded",
}

func stripMetadata(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		for _, h := range stripHeaders {
			r.Header.Del(h)
		}
		next.ServeHTTP(w, r)
	})
}
