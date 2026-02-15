"use client";

import { Phone, PhoneOff, PhoneMissed, PhoneIncoming, PhoneOutgoing } from "lucide-react";
import type { CallEvent } from "@entities/message/types";

interface CallEventBubbleProps {
  event: CallEvent;
  isOwn: boolean;
  timestamp: number;
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m > 0 ? `${m}:${s.toString().padStart(2, "0")}` : `0:${s.toString().padStart(2, "0")}`;
}

function resolveLabel(event: CallEvent, isOwn: boolean): { icon: typeof Phone; label: string; color: string } {
  const mediaLabel = event.media === "video" ? "Видеозвонок" : "Голосовой звонок";

  switch (event.endReason) {
    case "missed":
      return {
        icon: PhoneMissed,
        label: isOwn ? `Пропущенный ${mediaLabel.toLowerCase()}` : `Пропущенный ${mediaLabel.toLowerCase()}`,
        color: "var(--nova-red, #ef4444)",
      };
    case "rejected":
      return {
        icon: PhoneOff,
        label: event.direction === "incoming" ? "Отклонённый звонок" : "Звонок отклонён",
        color: "var(--nova-red, #ef4444)",
      };
    case "busy":
      return {
        icon: PhoneOff,
        label: "Абонент занят",
        color: "var(--text-secondary)",
      };
    case "cancelled":
      return {
        icon: PhoneOff,
        label: event.direction === "outgoing" ? "Отменённый звонок" : "Пропущенный звонок",
        color: "var(--text-secondary)",
      };
    case "failed":
      return {
        icon: PhoneOff,
        label: "Не удалось позвонить",
        color: "var(--nova-red, #ef4444)",
      };
    case "completed": {
      const Icon = event.direction === "outgoing" ? PhoneOutgoing : PhoneIncoming;
      const dur = event.duration ? ` · ${formatDuration(event.duration)}` : "";
      return {
        icon: Icon,
        label: `${mediaLabel}${dur}`,
        color: "var(--accent-color, #10b981)",
      };
    }
  }
}

export function CallEventBubble({ event, isOwn, timestamp }: CallEventBubbleProps) {
  const { icon: Icon, label, color } = resolveLabel(event, isOwn);
  const time = new Date(timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  return (
    <div className="flex justify-center py-1">
      <div
        className="flex items-center gap-2 px-4 py-2 rounded-xl"
        style={{ background: "rgba(255,255,255,0.03)" }}
      >
        <Icon className="w-4 h-4 shrink-0" style={{ color }} />
        <span className="text-[12px] text-text-primary">{label}</span>
        <span className="text-[10px] text-text-disabled" suppressHydrationWarning>{time}</span>
      </div>
    </div>
  );
}
