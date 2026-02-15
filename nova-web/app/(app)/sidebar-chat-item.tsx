"use client";

import { memo } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Icon } from "@shared/ui/icon";
import { ContactAvatar } from "@shared/ui/user-avatar";
import { Bot } from "lucide-react";
import { ORGANIC_SPRING, PRESS_TAP } from "@shared/config/motion";
import { chatHref } from "@shared/stores/chat-helpers";
import { usePresenceStore } from "@shared/stores/presence-store";
import { useContactsStore } from "@shared/stores/contacts-store";
import type { ChatPreview } from "@entities/message/types";

function resolvePresenceFp(fp: string): string {
  if (fp.length >= 32) return fp;
  const contacts = useContactsStore.getState().contacts;
  for (const key of contacts.keys()) {
    if (key.startsWith(fp.toLowerCase())) return key;
  }
  return fp;
}

interface ChatItemProps {
  chat: ChatPreview;
  active: boolean;
  collapsed?: boolean;
  onNav?: () => void;
}

export const SidebarChatItem = memo(function SidebarChatItem({ chat, active, collapsed, onNav }: ChatItemProps) {
  const online = usePresenceStore((s) => {
    const fp = resolvePresenceFp(chat.fingerprint);
    return s.statuses.get(fp)?.online ?? false;
  });

  const time = chat.lastMessageTime
    ? new Date(chat.lastMessageTime).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";

  return (
    <motion.div whileTap={PRESS_TAP} transition={ORGANIC_SPRING} className="chat-list-item px-2">
      <Link
        href={chatHref(chat.chatId)}
        onClick={onNav}
        className={`flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors duration-100 ${
          active ? "bg-[var(--accent-color-10)]" : "hover:bg-[var(--accent-color-10)]"
        }`}
      >
        <div className="relative shrink-0">
          <ContactAvatar
            fingerprint={chat.fingerprint}
            avatarUrl={chat.avatarUrl}
            size={44}
          />
          {chat.isBot ? (
            <span
              className="absolute -bottom-0.5 -right-0.5 w-4 h-4 flex items-center justify-center"
              style={{
                borderRadius: 7,
                background: "var(--accent-color)",
                border: "2px solid var(--bg-primary)",
              }}
            >
              <Icon icon={Bot} size={9} className="text-white" />
            </span>
          ) : online ? (
            <span
              className="absolute -bottom-0.5 -right-0.5 w-3 h-3"
              style={{
                borderRadius: 6,
                background: "#5BA88F",
                border: "2.5px solid var(--bg-primary)",
              }}
            />
          ) : null}
        </div>

        {!collapsed && (
          <div className="flex-1 min-w-0">
            <div className="flex justify-between items-baseline">
              <span className="text-sm font-semibold text-text-primary truncate tracking-[-0.01em]">
                {chat.displayName}
              </span>
              <span className="text-xs text-text-disabled shrink-0 ml-2" suppressHydrationWarning>
                {time}
              </span>
            </div>
            <div className="flex justify-between items-center mt-0.5">
              <span className="text-xs text-text-secondary truncate">
                {chat.lastMessage}
              </span>
              <UnreadBadge count={chat.unreadCount} />
            </div>
          </div>
        )}
      </Link>
    </motion.div>
  );
});

function UnreadBadge({ count }: { count: number }) {
  if (count <= 0) return null;

  return (
    <AnimatePresence>
      <motion.span
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        exit={{ scale: 0 }}
        transition={{ type: "spring", stiffness: 400, damping: 30 }}
        className="shrink-0 ml-2 min-w-[22px] h-[22px] px-1.5 flex items-center justify-center
                   text-white text-[11px] font-semibold"
        style={{
          borderRadius: 11,
          background: "linear-gradient(135deg, var(--accent-color), #C4898F)",
        }}
      >
        {count > 99 ? "99+" : count}
      </motion.span>
    </AnimatePresence>
  );
}
