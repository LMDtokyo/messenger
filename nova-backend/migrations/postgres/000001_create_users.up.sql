CREATE TABLE IF NOT EXISTS users (
    id           TEXT        NOT NULL,
    public_key   BYTEA       NOT NULL,
    display_name VARCHAR(64) NOT NULL DEFAULT 'Anonymous',
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT users_pkey PRIMARY KEY (id)
) PARTITION BY HASH (id);

CREATE TABLE users_p0 PARTITION OF users FOR VALUES WITH (modulus 8, remainder 0);
CREATE TABLE users_p1 PARTITION OF users FOR VALUES WITH (modulus 8, remainder 1);
CREATE TABLE users_p2 PARTITION OF users FOR VALUES WITH (modulus 8, remainder 2);
CREATE TABLE users_p3 PARTITION OF users FOR VALUES WITH (modulus 8, remainder 3);
CREATE TABLE users_p4 PARTITION OF users FOR VALUES WITH (modulus 8, remainder 4);
CREATE TABLE users_p5 PARTITION OF users FOR VALUES WITH (modulus 8, remainder 5);
CREATE TABLE users_p6 PARTITION OF users FOR VALUES WITH (modulus 8, remainder 6);
CREATE TABLE users_p7 PARTITION OF users FOR VALUES WITH (modulus 8, remainder 7);

CREATE TABLE IF NOT EXISTS sessions (
    id            UUID        NOT NULL DEFAULT gen_random_uuid(),
    user_id       TEXT        NOT NULL,
    device_id     VARCHAR(64) NOT NULL,
    device_name   VARCHAR(128) NOT NULL DEFAULT '',
    refresh_token VARCHAR(512) NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT sessions_pkey PRIMARY KEY (id),
    CONSTRAINT sessions_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX idx_sessions_user_id ON sessions (user_id);
CREATE INDEX idx_sessions_refresh_token ON sessions (refresh_token);
CREATE INDEX idx_sessions_device ON sessions (user_id, device_id);

CREATE TABLE IF NOT EXISTS key_bundles (
    user_id            TEXT   NOT NULL,
    signed_pre_key     BYTEA  NOT NULL,
    signed_pre_key_sig BYTEA  NOT NULL,
    signed_pre_key_id  BIGINT NOT NULL,
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT key_bundles_pkey PRIMARY KEY (user_id),
    CONSTRAINT key_bundles_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS one_time_pre_keys (
    id      BIGSERIAL NOT NULL,
    user_id TEXT      NOT NULL,
    key     BYTEA     NOT NULL,
    used    BOOLEAN   NOT NULL DEFAULT false,
    CONSTRAINT otpk_pkey PRIMARY KEY (id),
    CONSTRAINT otpk_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE INDEX idx_otpk_user_unused ON one_time_pre_keys (user_id) WHERE used = false;
