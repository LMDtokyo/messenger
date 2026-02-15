"use client";

import { useState, useEffect } from "react";
import { Check, CheckCheck, Timer, Clock, AlertCircle } from "lucide-react";
import type { BubbleStyle } from "@shared/config/themes";
import type { DecryptedMessage } from "@entities/message/types";

export function TtlBadge({ expiresAt, ttl }: { expiresAt?: number; ttl: number }) {
  const [remaining, setRemaining] = useState(() =>
    expiresAt ? Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000)) : ttl
  );

  useEffect(() => {
    if (!expiresAt) return;
    const tick = () => setRemaining(Math.max(0, Math.ceil((expiresAt - Date.now()) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [expiresAt]);

  const label = remaining >= 3600
    ? `${Math.ceil(remaining / 3600)}ч`
    : remaining >= 60
      ? `${Math.ceil(remaining / 60)}м`
      : `${remaining}с`;

  return (
    <span className="flex items-center gap-0.5 text-nova-amber">
      <Timer className="w-[9px] h-[9px]" />
      <span className="text-[9px] leading-none">{label}</span>
    </span>
  );
}

export function resolveBubble(
  style: BubbleStyle,
  isOwn: boolean
): React.CSSProperties {
  switch (style) {
    case "flat":
      return {
        background: isOwn ? "var(--bubble-own)" : "var(--bubble-other)",
        border: isOwn ? "none" : "1px solid var(--border-primary)",
        boxShadow: "var(--shadow-sm)",
      };
    case "gradient":
      return {
        background: isOwn
          ? "linear-gradient(160deg, var(--bubble-own) 0%, var(--accent-color-10) 100%)"
          : "linear-gradient(160deg, var(--bubble-other) 0%, var(--bg-tertiary) 100%)",
        border: isOwn ? "none" : "1px solid var(--border-primary)",
        boxShadow: "var(--shadow-sm)",
      };
    case "outlined":
      return {
        background: "transparent",
        border: isOwn
          ? "1px solid var(--accent-color-30)"
          : "1px solid var(--border-primary)",
      };
  }
}

export function resolveBgStyle(
  bg: { type: string; value: string }
): React.CSSProperties {
  if (bg.type === "solid" && bg.value !== "transparent") {
    return { background: bg.value };
  }
  if (bg.type === "gradient") {
    return { background: bg.value };
  }
  if (bg.type === "image") {
    return {
      backgroundImage: `url(${bg.value})`,
      backgroundSize: "cover",
      backgroundPosition: "center",
    };
  }
  return {};
}

export function StatusIcon({ status }: { status: DecryptedMessage["status"] }) {
  switch (status) {
    case "read":
      return <CheckCheck className="w-[13px] h-[13px] text-[var(--accent-color)]" />;
    case "delivered":
      return <CheckCheck className="w-[13px] h-[13px] text-text-disabled" />;
    case "sent":
      return <Check className="w-[13px] h-[13px] text-text-disabled" />;
    case "sending":
      return <Clock className="w-[11px] h-[11px] text-text-disabled animate-pulse" />;
    case "failed":
      return <AlertCircle className="w-[12px] h-[12px] text-nova-red" />;
    default:
      return null;
  }
}
