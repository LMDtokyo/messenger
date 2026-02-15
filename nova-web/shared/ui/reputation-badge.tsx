"use client";

import { Icon } from "@shared/ui/icon";
import { Zap, Bot, Shield } from "lucide-react";

type TrustLevel = "newcomer" | "trusted" | "veteran" | "bot" | "system";

interface ReputationBadgeProps {
  level: TrustLevel;
  credits?: number;
  size?: "sm" | "md";
}

const LEVEL_CONFIG: Record<TrustLevel, { color: string; bg: string; label: string }> = {
  newcomer: { color: "text-nova-red", bg: "bg-nova-red/10", label: "New" },
  trusted: { color: "text-nova-amber", bg: "bg-nova-amber/10", label: "Trusted" },
  veteran: { color: "text-nova-mint", bg: "bg-nova-mint/10", label: "Veteran" },
  bot: { color: "text-indigo-500", bg: "bg-indigo-500/10", label: "Bot" },
  system: { color: "text-nova-mint", bg: "bg-nova-amber/10", label: "System" },
};

const LEVEL_ICON = { system: Shield, bot: Bot } as const;

export function ReputationBadge({ level, credits, size = "sm" }: ReputationBadgeProps) {
  const cfg = LEVEL_CONFIG[level];
  const iconSize = size === "sm" ? 8 : 10;
  const textClass = size === "sm" ? "text-[10px]" : "text-xs";
  const padding = size === "sm" ? "px-1.5 py-0.5" : "px-2 py-1";
  const BadgeIcon = LEVEL_ICON[level as keyof typeof LEVEL_ICON] ?? Zap;

  return (
    <span className={`inline-flex items-center gap-1 rounded ${padding} ${cfg.bg}`}>
      <Icon icon={BadgeIcon} size={iconSize} className={cfg.color} />
      <span className={`${textClass} font-mono ${cfg.color}`}>
        {cfg.label}
        {credits !== undefined && ` · ${credits}`}
      </span>
    </span>
  );
}
