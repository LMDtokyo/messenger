CREATE TABLE IF NOT EXISTS media_files (
    media_id          TEXT        NOT NULL,
    owner_fingerprint TEXT        NOT NULL,
    encrypted_hash    BYTEA,
    size_bytes        BIGINT      NOT NULL DEFAULT 0,
    content_type      VARCHAR(128) NOT NULL DEFAULT 'application/octet-stream',
    bucket            VARCHAR(64) NOT NULL,
    object_key        TEXT        NOT NULL,
    status            SMALLINT    NOT NULL DEFAULT 1,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT media_files_pkey PRIMARY KEY (media_id)
);

CREATE INDEX idx_media_owner ON media_files (owner_fingerprint);
CREATE INDEX idx_media_status ON media_files (status) WHERE status = 1;

CREATE TABLE IF NOT EXISTS media_quotas (
    user_fingerprint TEXT   NOT NULL,
    used_bytes       BIGINT NOT NULL DEFAULT 0,
    max_bytes        BIGINT NOT NULL DEFAULT 5368709120,
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT media_quotas_pkey PRIMARY KEY (user_fingerprint)
);
