CREATE TABLE bot_keys (
    bot_id     TEXT PRIMARY KEY REFERENCES bots(bot_id) ON DELETE CASCADE,
    public_key BYTEA NOT NULL CHECK (octet_length(public_key) = 32),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE bot_updates (
    update_id  BIGSERIAL PRIMARY KEY,
    bot_id     TEXT NOT NULL REFERENCES bots(bot_id),
    sender_fp  TEXT NOT NULL,
    content    TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_bot_updates_bot ON bot_updates(bot_id, update_id);

CREATE TABLE bot_webhooks (
    bot_id TEXT PRIMARY KEY REFERENCES bots(bot_id) ON DELETE CASCADE,
    url    TEXT NOT NULL,
    secret TEXT NOT NULL
);
