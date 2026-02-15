CREATE KEYSPACE IF NOT EXISTS nova
WITH replication = {
    'class': 'NetworkTopologyStrategy',
    'datacenter1': 3
} AND durable_writes = true;

USE nova;

CREATE TABLE IF NOT EXISTS messages (
    chat_id                TEXT,
    message_id             TIMEUUID,
    timestamp              TIMESTAMP,
    recipient_fingerprint  TEXT,
    sealed_sender_envelope BLOB,
    sender_fingerprint     TEXT,
    content_type           TINYINT,
    ttl_seconds            INT,
    PRIMARY KEY ((chat_id), timestamp, message_id)
) WITH CLUSTERING ORDER BY (timestamp DESC, message_id DESC)
  AND compaction = {
      'class': 'TimeWindowCompactionStrategy',
      'compaction_window_size': 1,
      'compaction_window_unit': 'DAYS'
  }
  AND gc_grace_seconds = 864000
  AND default_time_to_live = 0;

CREATE TABLE IF NOT EXISTS delivery_status (
    chat_id                TEXT,
    message_id             TIMEUUID,
    recipient_fingerprint  TEXT,
    status                 TINYINT,
    updated_at             TIMESTAMP,
    PRIMARY KEY ((chat_id), message_id, recipient_fingerprint)
) WITH CLUSTERING ORDER BY (message_id DESC);

CREATE TABLE IF NOT EXISTS user_chats (
    user_fingerprint TEXT,
    chat_id          TEXT,
    last_message_at  TIMESTAMP,
    unread_count     COUNTER,
    PRIMARY KEY ((user_fingerprint), last_message_at, chat_id)
) WITH CLUSTERING ORDER BY (last_message_at DESC);
