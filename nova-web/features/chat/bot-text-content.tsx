"use client";

import { useState, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { chatHref } from "@shared/stores/chat-helpers";
import { Check, Copy } from "lucide-react";
import { Icon } from "@shared/ui/icon";
import { sanitizeText } from "@shared/lib/sanitize";
import { copyToClipboard } from "@shared/lib/clipboard";

const TOKEN_EXPIRY_MS = 300_000;

interface BotTextContentProps {
  content: string;
  messageTimestamp: number;
}

type Segment =
  | { type: "text"; value: string }
  | { type: "token"; value: string }
  | { type: "username"; value: string; botId: string };

const TOKEN_RE = /\bbot_[a-f0-9]{32,128}\b/g;
const USERNAME_RE = /@([a-z][a-z0-9_]*_bot)\b/g;

function parseSegments(raw: string): Segment[] {
  const text = sanitizeText(raw);
  const matches: { start: number; end: number; segment: Segment }[] = [];

  for (const m of text.matchAll(TOKEN_RE)) {
    matches.push({
      start: m.index!,
      end: m.index! + m[0].length,
      segment: { type: "token", value: m[0] },
    });
  }

  for (const m of text.matchAll(USERNAME_RE)) {
    matches.push({
      start: m.index!,
      end: m.index! + m[0].length,
      segment: { type: "username", value: m[0], botId: m[1] },
    });
  }

  matches.sort((a, b) => a.start - b.start);

  const segments: Segment[] = [];
  let cursor = 0;

  for (const m of matches) {
    if (m.start < cursor) continue;
    if (m.start > cursor) {
      segments.push({ type: "text", value: text.slice(cursor, m.start) });
    }
    segments.push(m.segment);
    cursor = m.end;
  }

  if (cursor < text.length) {
    segments.push({ type: "text", value: text.slice(cursor) });
  }

  return segments;
}

export function BotTextContent({ content, messageTimestamp }: BotTextContentProps) {
  const segments = parseSegments(content);

  return (
    <p className="leading-relaxed" style={{ color: "var(--text-primary)" }}>
      {segments.map((seg, i) => {
        switch (seg.type) {
          case "token":
            return <CopyableToken key={i} token={seg.value} messageTimestamp={messageTimestamp} />;
          case "username":
            return <ClickableUsername key={i} display={seg.value} botId={seg.botId} />;
          default:
            return <span key={i}>{seg.value}</span>;
        }
      })}
    </p>
  );
}

function CopyableToken({ token, messageTimestamp }: { token: string; messageTimestamp: number }) {
  const [copied, setCopied] = useState(false);
  const [expired, setExpired] = useState(() => Date.now() > messageTimestamp + TOKEN_EXPIRY_MS);

  useEffect(() => {
    if (expired) return;
    const remaining = messageTimestamp + TOKEN_EXPIRY_MS - Date.now();
    if (remaining <= 0) {
      setExpired(true);
      return;
    }
    const timer = setTimeout(() => setExpired(true), remaining);
    return () => clearTimeout(timer);
  }, [messageTimestamp, expired]);

  const handleCopy = useCallback(async () => {
    await copyToClipboard(token);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [token]);

  if (expired) {
    return (
      <span className="inline-flex items-center font-mono text-[13px] text-text-disabled
        bg-nova-smoke/20 rounded px-1.5 py-0.5 break-all leading-tight">
        [TOKEN EXPIRED/COPIED]
      </span>
    );
  }

  return (
    <span
      role="button"
      tabIndex={0}
      onClick={handleCopy}
      onKeyDown={(e) => { if (e.key === "Enter") handleCopy(); }}
      className="inline-flex items-center gap-1 font-mono text-[13px] text-[var(--accent-color)]
        bg-[var(--accent-color)]/10 rounded px-1.5 py-0.5 cursor-pointer
        hover:bg-[var(--accent-color)]/20 active:scale-[0.98] transition-all
        break-all leading-tight select-none"
    >
      {token}
      <Icon
        icon={copied ? Check : Copy}
        size={12}
        className={copied ? "text-nova-mint shrink-0" : "text-[var(--accent-color)]/60 shrink-0"}
      />
    </span>
  );
}

function ClickableUsername({ display, botId }: { display: string; botId: string }) {
  const router = useRouter();

  const handleClick = useCallback(() => {
    router.push(chatHref(botId));
  }, [router, botId]);

  return (
    <span
      role="link"
      tabIndex={0}
      onClick={handleClick}
      onKeyDown={(e) => { if (e.key === "Enter") handleClick(); }}
      className="text-[var(--accent-color)] font-medium cursor-pointer
        hover:underline hover:text-[var(--accent-color)]/80 transition-colors"
    >
      {display}
    </span>
  );
}
