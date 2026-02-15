ALTER TABLE bot_updates
  ADD COLUMN update_type TEXT NOT NULL DEFAULT 'message',
  ADD COLUMN callback_data TEXT NOT NULL DEFAULT '',
  ADD COLUMN message_id TEXT NOT NULL DEFAULT '';

CREATE TABLE IF NOT EXISTS bot_commands (
  bot_id TEXT NOT NULL REFERENCES bots(bot_id) ON DELETE CASCADE,
  command TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  sort_order SMALLINT NOT NULL DEFAULT 0,
  PRIMARY KEY (bot_id, command)
);
