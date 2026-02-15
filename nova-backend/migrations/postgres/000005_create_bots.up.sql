CREATE TABLE bots (
    bot_id       TEXT PRIMARY KEY,
    owner_id     TEXT NOT NULL,
    display_name TEXT NOT NULL,
    description  TEXT NOT NULL DEFAULT '',
    avatar_url   TEXT NOT NULL DEFAULT '',
    token_hash   BYTEA NOT NULL,
    active       BOOLEAN NOT NULL DEFAULT true,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_bots_owner_id ON bots(owner_id);

CREATE TABLE bot_conversations (
    bot_id           TEXT NOT NULL REFERENCES bots(bot_id),
    user_fingerprint TEXT NOT NULL,
    started_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (bot_id, user_fingerprint)
);
