CREATE TABLE IF NOT EXISTS contacts (
    owner_id      TEXT         NOT NULL,
    fingerprint   TEXT         NOT NULL,
    display_name  VARCHAR(64)  NOT NULL DEFAULT '',
    public_key    TEXT         NOT NULL DEFAULT '',
    avatar_url    VARCHAR(512) NOT NULL DEFAULT '',
    added_at      TIMESTAMPTZ  NOT NULL DEFAULT now(),
    verified      BOOLEAN      NOT NULL DEFAULT false,
    updated_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
    deleted       BOOLEAN      NOT NULL DEFAULT false,
    CONSTRAINT contacts_pkey PRIMARY KEY (owner_id, fingerprint),
    CONSTRAINT contacts_owner_fk FOREIGN KEY (owner_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX idx_contacts_owner ON contacts (owner_id) WHERE deleted = false;
CREATE INDEX idx_contacts_updated ON contacts (owner_id, updated_at);

CREATE TABLE IF NOT EXISTS user_settings (
    user_id                  TEXT         NOT NULL,
    display_name             VARCHAR(64)  NOT NULL DEFAULT '',
    privacy_overlay_enabled  BOOLEAN      NOT NULL DEFAULT true,
    panic_hotkey             VARCHAR(32)  NOT NULL DEFAULT 'Ctrl+Shift+X',
    panic_clean_messages     BOOLEAN      NOT NULL DEFAULT true,
    panic_clean_keys         BOOLEAN      NOT NULL DEFAULT true,
    panic_clean_media        BOOLEAN      NOT NULL DEFAULT true,
    ohttp_relay              VARCHAR(256) NOT NULL DEFAULT 'default',
    cache_retention_days     INT          NOT NULL DEFAULT 30,
    status_emoji             VARCHAR(8)   NOT NULL DEFAULT '',
    status_text              VARCHAR(128) NOT NULL DEFAULT '',
    notifications_enabled    BOOLEAN      NOT NULL DEFAULT true,
    notification_sound       BOOLEAN      NOT NULL DEFAULT true,
    notify_dms               BOOLEAN      NOT NULL DEFAULT true,
    notify_groups            BOOLEAN      NOT NULL DEFAULT true,
    anonymous_push           BOOLEAN      NOT NULL DEFAULT true,
    hide_preview             BOOLEAN      NOT NULL DEFAULT false,
    auto_cleanup_enabled     BOOLEAN      NOT NULL DEFAULT false,
    auto_cleanup_days        INT          NOT NULL DEFAULT 90,
    auto_destruct_days       INT          NOT NULL DEFAULT 0,
    updated_at               TIMESTAMPTZ  NOT NULL DEFAULT now(),
    CONSTRAINT user_settings_pkey PRIMARY KEY (user_id),
    CONSTRAINT user_settings_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);
