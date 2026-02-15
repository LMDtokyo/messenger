"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { LayoutGroup } from "framer-motion";
import { Icon } from "@shared/ui/icon";
import { Bookmark, Bot, Contact } from "lucide-react";
import { useChatStore, getSavedChatId } from "@shared/stores/chat-store";
import { chatHref, toShortId } from "@shared/stores/chat-helpers";
import { useAuthStore } from "@shared/stores/auth-store";
import { NOVAFATHER_BOT_ID, NOVAFATHER_DISPLAY_NAME } from "@shared/config/novafather";
import { SidebarChatItem } from "./sidebar-chat-item";

interface ChatListProps {
  query: string;
  collapsed?: boolean;
  onNav?: () => void;
}

interface PinnedItemProps {
  href: string;
  icon: typeof Bookmark;
  label: string;
  collapsed?: boolean;
  onNav?: () => void;
}

function PinnedItem({ href, icon, label, collapsed, onNav }: PinnedItemProps) {
  return (
    <Link
      href={href}
      onClick={onNav}
      className="flex items-center gap-3 px-3 py-2 mx-2 rounded-xl
                 hover:bg-[var(--accent-color-10)] transition-colors duration-100"
    >
      <span className="shrink-0 w-10 h-10 rounded-xl bg-[var(--accent-color-10)] flex items-center justify-center">
        <Icon icon={icon} size={18} className="text-[var(--accent-color)]" />
      </span>
      {!collapsed && (
        <span className="text-sm font-medium text-text-primary tracking-[-0.01em]">
          {label}
        </span>
      )}
    </Link>
  );
}

export function SidebarChatList({ query, collapsed, onNav }: ChatListProps) {
  const fingerprint = useAuthStore((s) => s.fingerprint) ?? "";
  const chatPreviews = useChatStore((s) => s.chatPreviews);
  const activeChatId = useChatStore((s) => s.activeChatId);

  const [savedChatId, setSavedChatId] = useState<string | null>(null);
  useEffect(() => { setSavedChatId(getSavedChatId()); }, [fingerprint]);

  const filtered = useMemo(
    () => query
      ? chatPreviews.filter((c) =>
          c.displayName.toLowerCase().includes(query.toLowerCase())
        )
      : chatPreviews,
    [chatPreviews, query],
  );

  return (
    <div className="flex-1 overflow-y-auto">
      {!query && (
        <>
          <PinnedItem
            href={savedChatId ? chatHref(savedChatId) : "/chat"}
            icon={Bookmark}
            label="Избранное"
            collapsed={collapsed}
            onNav={onNav}
          />
          <PinnedItem
            href={chatHref(NOVAFATHER_BOT_ID)}
            icon={Bot}
            label={NOVAFATHER_DISPLAY_NAME}
            collapsed={collapsed}
            onNav={onNav}
          />
          <PinnedItem
            href="/search"
            icon={Contact}
            label="Контакты"
            collapsed={collapsed}
            onNav={onNav}
          />
          <div className="h-px mx-5 my-1" style={{ background: "var(--border-primary)" }} />
        </>
      )}

      <LayoutGroup>
        {filtered.map((chat) => (
          <SidebarChatItem
            key={chat.chatId}
            chat={chat}
            active={activeChatId === chat.chatId}
            collapsed={collapsed}
            onNav={onNav}
          />
        ))}
      </LayoutGroup>
    </div>
  );
}
