DROP TABLE IF EXISTS bot_commands;

ALTER TABLE bot_updates
  DROP COLUMN IF EXISTS update_type,
  DROP COLUMN IF EXISTS callback_data,
  DROP COLUMN IF EXISTS message_id;
