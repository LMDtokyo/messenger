"use client";

import { useState, useMemo } from "react";
import { Icon } from "@shared/ui/icon";
import { FractalAvatar } from "@shared/ui/fractal-avatar";
import { MobileHeader } from "@shared/ui/mobile-header";
import { useBackSwipe } from "@shared/hooks/use-back-swipe";
import { useChatStore } from "@shared/stores/chat-store";
import { useContactsStore } from "@shared/stores/contacts-store";
import { useAuthStore } from "@shared/stores/auth-store";
import {
  Phone,
  Video,
  PhoneIncoming,
  PhoneOutgoing,
  PhoneMissed,
  Lock,
} from "lucide-react";
import type { CallEvent } from "@entities/message/types";

interface CallEntry {
  id: string;
  chatId: string;
  fingerprint: string;
  displayName: string;
  type: "incoming" | "outgoing" | "missed";
  media: "voice" | "video";
  duration: string;
  timestamp: number;
}

const CALL_ICON = {
  incoming: PhoneIncoming,
  outgoing: PhoneOutgoing,
  missed: PhoneMissed,
} as const;

const CALL_COLOR = {
  incoming: "text-nova-mint",
  outgoing: "text-text-secondary",
  missed: "text-nova-red",
} as const;

function formatDuration(seconds?: number): string {
  if (!seconds) return "—";
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function resolveType(event: CallEvent): "incoming" | "outgoing" | "missed" {
  if (event.endReason === "missed" || (event.endReason === "cancelled" && event.direction === "incoming")) {
    return "missed";
  }
  return event.direction;
}

type Filter = "all" | "missed";

export default function CallsPage() {
  const [filter, setFilter] = useState<Filter>("all");
  useBackSwipe("/chat");

  const messages = useChatStore((s) => s.messages);
  const myFp = useAuthStore((s) => s.fingerprint);
  const contacts = useContactsStore((s) => s.contacts);

  const calls = useMemo<CallEntry[]>(() => {
    const entries: CallEntry[] = [];
    for (const [chatId, msgs] of messages) {
      for (const msg of msgs) {
        if (!msg.callEvent) continue;
        const isOwn = msg.senderFingerprint === myFp;
        const remoteFp = isOwn ? chatId : msg.senderFingerprint;
        const contact = contacts.get(remoteFp.toLowerCase());
        entries.push({
          id: msg.id,
          chatId,
          fingerprint: remoteFp,
          displayName: contact?.displayName || remoteFp.slice(0, 8),
          type: resolveType(msg.callEvent),
          media: msg.callEvent.media,
          duration: formatDuration(msg.callEvent.duration),
          timestamp: msg.timestamp,
        });
      }
    }
    entries.sort((a, b) => b.timestamp - a.timestamp);
    return entries;
  }, [messages, myFp, contacts]);

  const filtered = filter === "missed" ? calls.filter((c) => c.type === "missed") : calls;

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <MobileHeader title="Звонки" />

      <div className="flex items-center gap-2 px-4 py-2 shrink-0">
        {(["all", "missed"] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3 min-h-[44px] rounded-full text-xs transition-colors ${
              filter === f
                ? "bg-[var(--accent-color)]/15 text-[var(--accent-color)]"
                : "text-text-secondary hover:bg-[var(--bg-tertiary)]/30"
            }`}
          >
            {f === "all" ? "Все" : "Пропущенные"}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <Icon icon={Phone} size={32} className="text-text-disabled mb-3" />
            <span className="text-sm text-text-disabled">
              {filter === "missed" ? "Нет пропущенных звонков" : "Нет звонков"}
            </span>
          </div>
        ) : (
          filtered.map((call) => <CallItem key={call.id} call={call} />)
        )}
      </div>
    </div>
  );
}

function CallItem({ call }: { call: CallEntry }) {
  const DirectionIcon = CALL_ICON[call.type];
  const colorClass = CALL_COLOR[call.type];

  const time = new Date(call.timestamp).toLocaleString([], {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <button className="w-full flex items-center gap-3 px-4 py-3 hover:bg-[var(--bg-tertiary)]/40 transition-colors">
      <FractalAvatar fingerprint={call.fingerprint} size={40} />

      <div className="flex-1 min-w-0 text-left">
        <span className={`text-sm font-medium block truncate ${call.type === "missed" ? "text-nova-red" : "text-text-primary"}`}>
          {call.displayName}
        </span>
        <div className="flex items-center gap-1.5">
          <Icon icon={DirectionIcon} size={12} className={colorClass} />
          <Icon icon={call.media === "video" ? Video : Phone} size={10} className="text-text-disabled" />
          <span className="text-xs text-text-disabled">{call.duration}</span>
          <Icon icon={Lock} size={8} className="text-nova-mint ml-0.5" />
        </div>
      </div>

      <span className="text-xs text-text-disabled shrink-0" suppressHydrationWarning>{time}</span>
    </button>
  );
}
