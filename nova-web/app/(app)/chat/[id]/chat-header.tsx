"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Icon } from "@shared/ui/icon";
import { ContactAvatar } from "@shared/ui/user-avatar";
import { ReputationBadge } from "@shared/ui/reputation-badge";
import { SafeName } from "@shared/ui/safe-text";
import { useContactsStore } from "@shared/stores/contacts-store";
import { usePresenceStore } from "@shared/stores/presence-store";
import { isSavedChat } from "@shared/stores/chat-store";
import { isBotId } from "@shared/config/novafather";
import { ORGANIC_SPRING, PRESS_TAP } from "@shared/config/motion";
import {
  ArrowLeft, Lock, MoreVertical, UserPlus,
  Phone, Video, Search, BellOff, CheckSquare,
  Ban, Trash2, Bookmark,
} from "lucide-react";

interface ChatHeaderProps {
  chatId: string;
  onToggleDetail: () => void;
  detailOpen: boolean;
  onAction: (key: string) => void;
}

const MENU_ITEMS = [
  { key: "add", icon: UserPlus, label: "Добавить контакт", savedHidden: true, botHidden: true },
  { key: "mute", icon: BellOff, label: "Убрать звук...", savedHidden: true },
  { key: "select", icon: CheckSquare, label: "Выберите сообщения" },
  { key: "divider" } as const,
  { key: "block", icon: Ban, label: "Заблокировать", danger: true, savedHidden: true, botHidden: true },
  { key: "delete", icon: Trash2, label: "Удалить чат", danger: true, savedHidden: true },
] as const;

function IconBtn({ icon, onClick }: { icon: typeof Phone; onClick?: () => void }) {
  return (
    <motion.button
      whileTap={PRESS_TAP}
      transition={ORGANIC_SPRING}
      onClick={onClick}
      className="w-9 h-9 flex items-center justify-center rounded-xl
                 bg-[var(--bg-tertiary)] hover:bg-[var(--bg-elevated)] transition-colors"
    >
      <Icon icon={icon} size={16} className="text-text-secondary" style={{ strokeWidth: 1.5 }} />
    </motion.button>
  );
}

export function ChatHeader({ chatId, onToggleDetail, detailOpen, onAction }: ChatHeaderProps) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const isSaved = isSavedChat(chatId);
  const contacts = useContactsStore((s) => s.contacts);
  const contact = contacts.get(chatId.toLowerCase());
  const fetchStatus = usePresenceStore((s) => s.fetchStatus);

  const fullFp = useMemo(() => {
    const lower = chatId.toLowerCase();
    if (lower.length >= 32) return lower;
    for (const fp of contacts.keys()) {
      if (fp.startsWith(lower)) return fp;
    }
    return lower;
  }, [chatId, contacts]);

  const presence = usePresenceStore((s) => s.getStatus(fullFp));

  const isBot = isBotId(chatId);
  const displayName = isSaved ? "Избранное" : (contact?.displayName || chatId.slice(0, 8));
  const isOnline = isSaved ? false : (presence?.online ?? false);

  useEffect(() => {
    if (isSaved || isBot || fullFp.length < 32) return;
    fetchStatus(fullFp);
  }, [fullFp, isSaved, isBot, fetchStatus]);

  useEffect(() => {
    if (!menuOpen) return;
    function handleClick(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("mousedown", handleClick);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClick);
      document.removeEventListener("keydown", handleKey);
    };
  }, [menuOpen]);

  const handleAction = (key: string) => {
    setMenuOpen(false);
    onAction(key);
  };

  return (
    <header
      className="h-14 px-3 md:px-4 flex items-center gap-2 shrink-0"
      style={{
        background: "var(--bg-secondary)",
        boxShadow: "0 1px 0 var(--border-primary)",
      }}
    >
      <motion.button
        whileTap={PRESS_TAP}
        onClick={() => router.push("/chat")}
        className="md:hidden p-1.5 -ml-1 rounded-xl hover:bg-[var(--bg-tertiary)] transition-colors"
      >
        <Icon icon={ArrowLeft} size={20} className="text-[var(--accent-color)]" style={{ strokeWidth: 1.5 }} />
      </motion.button>

      <button
        onClick={onToggleDetail}
        className="flex items-center gap-3 flex-1 min-w-0 hover:opacity-80 transition-opacity"
      >
        {isSaved ? (
          <span
            className="shrink-0 flex items-center justify-center"
            style={{
              width: 40, height: 40, borderRadius: "35%",
              background: "var(--accent-color-10)",
            }}
          >
            <Bookmark className="w-[18px] h-[18px] text-[var(--accent-color)]" />
          </span>
        ) : (
          <ContactAvatar fingerprint={chatId} avatarUrl={contact?.avatarUrl} size={40} />
        )}

        <div className="text-left min-w-0">
          <div className="flex items-center gap-1.5">
            <SafeName sanitized className="text-sm font-semibold text-text-primary truncate">
              {displayName}
            </SafeName>
            {isBot && (
              <span
                className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wide"
                style={{
                  background: "var(--accent-color-20)",
                  color: "var(--accent-color)",
                }}
              >
                bot
              </span>
            )}
            {contact?.verified && <ReputationBadge level="trusted" size="sm" />}
          </div>
          <SubtitleRow isBot={isBot} isSaved={isSaved} isOnline={isOnline} />
        </div>
      </button>

      <div className="flex items-center gap-1.5">
        {!isSaved && !isBot && (
          <>
            <IconBtn icon={Phone} onClick={() => onAction("voice")} />
            <IconBtn icon={Video} onClick={() => onAction("video")} />
          </>
        )}
        {isBot && <IconBtn icon={Search} onClick={() => onAction("search")} />}

        <div className="relative" ref={menuRef}>
          <IconBtn icon={MoreVertical} onClick={() => setMenuOpen((v) => !v)} />

          <AnimatePresence>
            {menuOpen && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: -4 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: -4 }}
                transition={ORGANIC_SPRING}
                className="absolute right-0 top-full mt-1 w-56 py-1.5 rounded-2xl z-50 overflow-hidden"
                style={{
                  background: "var(--bg-elevated)",
                  boxShadow: "var(--shadow-lg)",
                }}
              >
                {MENU_ITEMS.map((item, i) => {
                  if (isSaved && "savedHidden" in item && item.savedHidden) return null;
                  if (isBot && "botHidden" in item && item.botHidden) return null;
                  if (item.key === "divider") {
                    if (isSaved) return null;
                    return (
                      <div
                        key={`div-${i}`}
                        className="my-1"
                        style={{ borderTop: "1px solid var(--border-primary)" }}
                      />
                    );
                  }
                  const mi = item as {
                    key: string; icon: typeof UserPlus;
                    label: string; danger?: boolean;
                  };
                  return (
                    <button
                      key={mi.key}
                      onClick={() => handleAction(mi.key)}
                      className="w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors
                                 hover:bg-[var(--accent-color-10)]"
                      style={{ color: mi.danger ? "var(--danger, #EF4444)" : "var(--text-primary)" }}
                    >
                      <Icon icon={mi.icon} size={16} className="shrink-0" />
                      {mi.label}
                    </button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </header>
  );
}

function SubtitleRow({ isBot, isSaved, isOnline }: {
  isBot: boolean; isSaved: boolean; isOnline: boolean;
}) {
  if (isSaved) return null;

  return (
    <div className="flex items-center gap-1.5 text-[11px] text-text-secondary">
      {isBot ? (
        <span className="text-[var(--accent-color)]">Управление ботами</span>
      ) : (
        <>
          {isOnline && (
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5" style={{ borderRadius: 4, background: "#5BA88F" }} />
              <span>в сети</span>
            </span>
          )}
          {!isOnline && <span className="text-text-disabled">не в сети</span>}
        </>
      )}
      <span className="text-text-disabled">·</span>
      <span className="flex items-center gap-1">
        <Icon icon={Lock} size={10} className="text-nova-mint" />
        <span className="text-nova-mint">E2E</span>
      </span>
    </div>
  );
}
