CREATE TABLE IF NOT EXISTS backups (
    backup_id TEXT PRIMARY KEY,
    owner_fingerprint TEXT NOT NULL UNIQUE,
    size_bytes BIGINT NOT NULL DEFAULT 0,
    checksum_sha256 TEXT NOT NULL DEFAULT '',
    bucket TEXT NOT NULL DEFAULT 'nova-backups',
    object_key TEXT NOT NULL,
    version INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
