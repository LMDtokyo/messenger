package usecase

import "errors"

var (
	ErrEmptyDisplayName  = errors.New("display name is required")
	ErrEmptyBotID        = errors.New("bot_id is required")
	ErrEmptyToken        = errors.New("bot_token is required")
	ErrEmptyRecipient    = errors.New("recipient is required")
	ErrEmptyContent      = errors.New("content is required")
	ErrEmptyCallbackData = errors.New("callback_data is required")
	ErrEmptyMessageID    = errors.New("message_id is required")
	ErrEmptyMediaID      = errors.New("media_id is required")
	ErrInvalidSize       = errors.New("size_bytes must be positive")
	ErrTooManyCommands   = errors.New("maximum 30 commands allowed")
	ErrInvalidCommand    = errors.New("command must start with /")
)
