export const SEED_PHRASE_LENGTH = 24;
export const SEED_DISPLAY_TIMEOUT_MS = 5 * 60 * 1000;

export const PANIC_REDIRECT_URL = "about:blank";

export const PRESENCE_HEARTBEAT_INTERVAL_MS = 15_000;
export const PRIVACY_OVERLAY_DELAY_MS = 0;

export const MESSAGE_MAX_WIDTH = 520;
export const SIDEBAR_WIDTH = 280;
export const DETAIL_PANEL_WIDTH = 320;

export const VIRTUAL_KEYBOARD_MASK_DELAY_MS = 100;
export const VIRTUAL_KEYBOARD_ROWS = [
  "qwertyuiop",
  "asdfghjkl",
  "zxcvbnm",
] as const;

export const DB_NAMES = [
  "nova-messages",
  "nova-keys",
  "nova-contacts",
] as const;
