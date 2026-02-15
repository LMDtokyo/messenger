package logger

import (
	"regexp"
	"strings"

	"go.uber.org/zap/zapcore"
)

var redactKeys = map[string]bool{
	"ip":              true,
	"remote_addr":     true,
	"remote":          true,
	"x_forwarded_for": true,
	"fingerprint":     true,
	"public_key":      true,
	"identity_key":    true,
	"seed":            true,
	"private_key":     true,
	"secret":          true,
	"token":           true,
	"refresh_token":   true,
	"access_token":    true,
	"authorization":   true,
	"bearer":          true,
}

var ipv4Re = regexp.MustCompile(`\b\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}\b`)
var ipv6Re = regexp.MustCompile(`[0-9a-fA-F]{1,4}(:[0-9a-fA-F]{1,4}){7}`)

type sanitizeCore struct {
	zapcore.Core
}

func newSanitizeCore(core zapcore.Core) zapcore.Core {
	return &sanitizeCore{Core: core}
}

func (c *sanitizeCore) With(fields []zapcore.Field) zapcore.Core {
	return &sanitizeCore{Core: c.Core.With(sanitizeFields(fields))}
}

func (c *sanitizeCore) Check(entry zapcore.Entry, ce *zapcore.CheckedEntry) *zapcore.CheckedEntry {
	if c.Core.Enabled(entry.Level) {
		return ce.AddCore(entry, c)
	}
	return ce
}

func (c *sanitizeCore) Write(entry zapcore.Entry, fields []zapcore.Field) error {
	entry.Message = sanitizeString(entry.Message)
	return c.Core.Write(entry, sanitizeFields(fields))
}

func sanitizeFields(fields []zapcore.Field) []zapcore.Field {
	out := make([]zapcore.Field, len(fields))
	for i, f := range fields {
		out[i] = sanitizeField(f)
	}
	return out
}

func sanitizeField(f zapcore.Field) zapcore.Field {
	key := strings.ToLower(f.Key)
	if redactKeys[key] {
		f.Type = zapcore.StringType
		f.String = "[REDACTED]"
		f.Integer = 0
		f.Interface = nil
		return f
	}
	if f.Type == zapcore.StringType {
		f.String = sanitizeString(f.String)
	}
	return f
}

func sanitizeString(s string) string {
	s = ipv4Re.ReplaceAllString(s, "[REDACTED_IP]")
	s = ipv6Re.ReplaceAllString(s, "[REDACTED_IP]")
	return s
}
