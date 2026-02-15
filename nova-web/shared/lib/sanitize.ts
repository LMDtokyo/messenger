const CONTROL_RE = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g;
const BIDI_RE = /[\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;
const ZWS_RE = /[\u200B\u200C\u200D\uFEFF]/g;
const COMBINING_OVERLOAD_RE = /[\u0300-\u036F]{4,}/g;
const TAG_RE = /[\uE0001-\uE007F]/gu;

export function sanitizeText(raw: string): string {
  return raw
    .normalize("NFKC")
    .replace(CONTROL_RE, "")
    .replace(BIDI_RE, "")
    .replace(ZWS_RE, "")
    .replace(COMBINING_OVERLOAD_RE, "")
    .replace(TAG_RE, "");
}

export function sanitizeDisplayName(raw: string, maxLen = 32): string {
  return sanitizeText(raw).trim().slice(0, maxLen);
}

export function truncateText(text: string, max: number): string {
  if (text.length <= max) return text;
  return text.slice(0, max) + "\u2026";
}
