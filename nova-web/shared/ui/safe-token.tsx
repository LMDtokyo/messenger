"use client";

import { useState, useEffect, useCallback } from "react";
import { Icon } from "@shared/ui/icon";
import { Eye, EyeOff, Copy, Check } from "lucide-react";
import { copyToClipboard } from "@shared/lib/clipboard";

interface SafeTokenProps {
  token: string;
}

export function SafeToken({ token }: SafeTokenProps) {
  const [visible, setVisible] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!visible) return;
    const timer = setTimeout(() => setVisible(false), 30_000);
    return () => clearTimeout(timer);
  }, [visible]);

  const handleCopy = useCallback(async () => {
    await copyToClipboard(token);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [token]);

  const masked = `bot_${"•".repeat(32)}`;

  return (
    <div className="surface rounded p-2 mt-1 flex items-center gap-2">
      <code className="text-xs font-mono text-nova-cyan flex-1 break-all">
        {visible ? token : masked}
      </code>
      <button
        onClick={() => setVisible((v) => !v)}
        className="p-1 rounded hover:bg-nova-graphite transition-colors shrink-0"
      >
        <Icon icon={visible ? EyeOff : Eye} size={14} className="text-text-secondary" />
      </button>
      <button
        onClick={handleCopy}
        className="p-1 rounded hover:bg-nova-graphite transition-colors shrink-0"
      >
        <Icon icon={copied ? Check : Copy} size={14} className={copied ? "text-nova-emerald" : "text-text-secondary"} />
      </button>
    </div>
  );
}
