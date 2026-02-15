package repository

import (
	"context"
	"errors"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"github.com/novamsg/backend/internal/user/domain"
)

type PostgresSettingsRepo struct {
	pool *pgxpool.Pool
}

func NewPostgresSettingsRepo(pool *pgxpool.Pool) *PostgresSettingsRepo {
	return &PostgresSettingsRepo{pool: pool}
}

func (r *PostgresSettingsRepo) Upsert(ctx context.Context, s *domain.Settings) error {
	_, err := r.pool.Exec(ctx,
		`INSERT INTO user_settings (
			user_id, display_name, privacy_overlay_enabled,
			panic_hotkey, panic_clean_messages, panic_clean_keys, panic_clean_media,
			ohttp_relay, cache_retention_days, status_emoji, status_text,
			notifications_enabled, notification_sound, notify_dms, notify_groups,
			anonymous_push, hide_preview, auto_cleanup_enabled, auto_cleanup_days,
			auto_destruct_days,
			theme_id, accent_color, border_radius, bubble_style,
			chat_bg_type, chat_bg_value, fractal_variant,
			updated_at
		) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,$26,$27,now())
		ON CONFLICT (user_id) DO UPDATE SET
			display_name = EXCLUDED.display_name,
			privacy_overlay_enabled = EXCLUDED.privacy_overlay_enabled,
			panic_hotkey = EXCLUDED.panic_hotkey,
			panic_clean_messages = EXCLUDED.panic_clean_messages,
			panic_clean_keys = EXCLUDED.panic_clean_keys,
			panic_clean_media = EXCLUDED.panic_clean_media,
			ohttp_relay = EXCLUDED.ohttp_relay,
			cache_retention_days = EXCLUDED.cache_retention_days,
			status_emoji = EXCLUDED.status_emoji,
			status_text = EXCLUDED.status_text,
			notifications_enabled = EXCLUDED.notifications_enabled,
			notification_sound = EXCLUDED.notification_sound,
			notify_dms = EXCLUDED.notify_dms,
			notify_groups = EXCLUDED.notify_groups,
			anonymous_push = EXCLUDED.anonymous_push,
			hide_preview = EXCLUDED.hide_preview,
			auto_cleanup_enabled = EXCLUDED.auto_cleanup_enabled,
			auto_cleanup_days = EXCLUDED.auto_cleanup_days,
			auto_destruct_days = EXCLUDED.auto_destruct_days,
			theme_id = EXCLUDED.theme_id,
			accent_color = EXCLUDED.accent_color,
			border_radius = EXCLUDED.border_radius,
			bubble_style = EXCLUDED.bubble_style,
			chat_bg_type = EXCLUDED.chat_bg_type,
			chat_bg_value = EXCLUDED.chat_bg_value,
			fractal_variant = EXCLUDED.fractal_variant,
			updated_at = now()`,
		s.UserID, s.DisplayName, s.PrivacyOverlayEnabled,
		s.PanicHotkey, s.PanicCleanMessages, s.PanicCleanKeys, s.PanicCleanMedia,
		s.OhttpRelay, s.CacheRetentionDays, s.StatusEmoji, s.StatusText,
		s.NotificationsEnabled, s.NotificationSound, s.NotifyDMs, s.NotifyGroups,
		s.AnonymousPush, s.HidePreview, s.AutoCleanupEnabled, s.AutoCleanupDays,
		s.AutoDestructDays,
		s.ThemeID, s.AccentColor, s.BorderRadius, s.BubbleStyle,
		s.ChatBgType, s.ChatBgValue, s.FractalVariant,
	)
	return err
}

func (r *PostgresSettingsRepo) Get(ctx context.Context, userID string) (*domain.Settings, error) {
	var s domain.Settings
	err := r.pool.QueryRow(ctx,
		`SELECT user_id, display_name, privacy_overlay_enabled,
			panic_hotkey, panic_clean_messages, panic_clean_keys, panic_clean_media,
			ohttp_relay, cache_retention_days, status_emoji, status_text,
			notifications_enabled, notification_sound, notify_dms, notify_groups,
			anonymous_push, hide_preview, auto_cleanup_enabled, auto_cleanup_days,
			auto_destruct_days,
			theme_id, accent_color, border_radius, bubble_style,
			chat_bg_type, chat_bg_value, fractal_variant
		 FROM user_settings WHERE user_id = $1`, userID,
	).Scan(
		&s.UserID, &s.DisplayName, &s.PrivacyOverlayEnabled,
		&s.PanicHotkey, &s.PanicCleanMessages, &s.PanicCleanKeys, &s.PanicCleanMedia,
		&s.OhttpRelay, &s.CacheRetentionDays, &s.StatusEmoji, &s.StatusText,
		&s.NotificationsEnabled, &s.NotificationSound, &s.NotifyDMs, &s.NotifyGroups,
		&s.AnonymousPush, &s.HidePreview, &s.AutoCleanupEnabled, &s.AutoCleanupDays,
		&s.AutoDestructDays,
		&s.ThemeID, &s.AccentColor, &s.BorderRadius, &s.BubbleStyle,
		&s.ChatBgType, &s.ChatBgValue, &s.FractalVariant,
	)
	if errors.Is(err, pgx.ErrNoRows) {
		return domain.DefaultSettings(userID), nil
	}
	if err != nil {
		return nil, err
	}
	return &s, nil
}
