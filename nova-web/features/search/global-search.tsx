"use client";

import { useState, useCallback, useRef, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Icon } from "@shared/ui/icon";
import { FractalAvatar } from "@shared/ui/fractal-avatar";
import { Search, Fingerprint, MessageSquare, Users, Bot, X } from "lucide-react";
import { SafeName, SafeText } from "@shared/ui/safe-text";
import { ReputationBadge } from "@shared/ui/reputation-badge";
import { useContactsStore } from "@shared/stores/contacts-store";
import { useChatStore } from "@shared/stores/chat-store";

export interface SearchResult {
  type: "contact" | "group" | "message" | "bot";
  id: string;
  fingerprint: string;
  title: string;
  subtitle: string;
}

const TYPE_CONFIG = {
  contact: { icon: Fingerprint, color: "text-[var(--accent-color)]" },
  group: { icon: Users, color: "text-nova-mint" },
  message: { icon: MessageSquare, color: "text-text-secondary" },
  bot: { icon: Bot, color: "text-indigo-500" },
} as const;

interface GlobalSearchProps {
  open: boolean;
  onClose: () => void;
  onSelect: (result: SearchResult) => void;
}

export function GlobalSearch({ open, onClose, onSelect }: GlobalSearchProps) {
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const contacts = useContactsStore((s) => s.contacts);
  const isContactsLoaded = useContactsStore((s) => s.isLoaded);
  const loadContacts = useContactsStore((s) => s.loadContacts);
  const messages = useChatStore((s) => s.messages);
  const chatPreviews = useChatStore((s) => s.chatPreviews);

  useEffect(() => {
    if (open && !isContactsLoaded) loadContacts();
  }, [open, isContactsLoaded, loadContacts]);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 100);
    } else {
      setQuery("");
    }
  }, [open]);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
      }
      if (e.key === "Escape" && open) {
        onClose();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const results = useMemo((): SearchResult[] => {
    const q = query.trim().toLowerCase();
    if (!q) return [];

    const out: SearchResult[] = [];

    for (const [fp, contact] of contacts) {
      if (
        contact.displayName.toLowerCase().includes(q) ||
        fp.toLowerCase().includes(q)
      ) {
        const preview = chatPreviews.find((p) => p.fingerprint === fp);
        out.push({
          type: "contact",
          id: preview?.chatId ?? fp,
          fingerprint: fp,
          title: contact.displayName || fp.slice(0, 8),
          subtitle: fp.slice(0, 16),
        });
      }
    }

    for (const p of chatPreviews) {
      if (p.isBot && p.displayName.toLowerCase().includes(q)) {
        out.push({
          type: "bot",
          id: p.chatId,
          fingerprint: p.fingerprint,
          title: p.displayName,
          subtitle: "Bot",
        });
      }
    }

    for (const [chatId, msgs] of messages) {
      for (const msg of msgs) {
        if (msg.content.toLowerCase().includes(q)) {
          const contact = contacts.get(msg.senderFingerprint.toLowerCase());
          out.push({
            type: "message",
            id: chatId,
            fingerprint: msg.senderFingerprint,
            title: contact?.displayName || msg.senderFingerprint.slice(0, 8),
            subtitle: msg.content.length > 60
              ? msg.content.slice(0, 60) + "..."
              : msg.content,
          });
          break;
        }
      }
    }

    return out.slice(0, 20);
  }, [query, contacts, messages, chatPreviews]);

  const handleSelect = useCallback(
    (result: SearchResult) => {
      onSelect(result);
      onClose();
    },
    [onSelect, onClose]
  );

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-50 flex items-start justify-center pt-[15vh]"
          onClick={onClose}
        >
          <div className="fixed inset-0 bg-black/60" />

          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -10 }}
            transition={{ duration: 0.15 }}
            className="relative w-full max-w-lg mx-4 surface-elevated rounded-xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 pt-4 pb-2">
              <div
                className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl"
                style={{ background: "var(--bg-primary)", border: "1px solid var(--border-primary)" }}
              >
                <Icon icon={Search} size={14} className="text-text-disabled shrink-0" />
                <input
                  ref={inputRef}
                  type="text"
                  name="nova-global-search"
                  autoComplete="off"
                  spellCheck={false}
                  data-lpignore="true"
                  data-form-type="other"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Поиск по отпечатку, имени..."
                  className="flex-1 bg-transparent text-[13px] text-text-primary placeholder:text-text-disabled focus:outline-none"
                />
                {query && (
                  <button
                    onClick={() => setQuery("")}
                    className="p-1 rounded-lg hover:bg-[var(--bg-tertiary)] transition-colors"
                  >
                    <Icon icon={X} size={14} className="text-text-secondary" />
                  </button>
                )}
                <kbd className="hidden sm:flex items-center gap-0.5 px-1.5 py-0.5 rounded-lg bg-[var(--bg-tertiary)] text-[10px] text-text-disabled">
                  ESC
                </kbd>
              </div>
            </div>

            <div className="max-h-80 overflow-y-auto">
              {query.trim() === "" ? (
                <div className="px-4 py-8 text-center">
                  <Icon icon={Fingerprint} size={24} className="text-text-disabled mx-auto mb-2" />
                  <p className="text-xs text-text-disabled">
                    Контакты, группы и сообщения
                  </p>
                  <p className="text-xs text-text-disabled mt-1 font-mono">
                    Вставьте отпечаток для точного поиска
                  </p>
                </div>
              ) : results.length === 0 ? (
                <div className="px-4 py-8 text-center">
                  <p className="text-xs text-text-disabled">
                    Нет результатов для &quot;{query}&quot;
                  </p>
                </div>
              ) : (
                <div className="py-1">
                  {results.map((result, i) => {
                    const cfg = TYPE_CONFIG[result.type];
                    return (
                      <button
                        key={`${result.type}-${result.id}-${i}`}
                        onClick={() => handleSelect(result)}
                        className="w-full flex items-center gap-3 px-4 py-2.5 hover:bg-[var(--accent-color-10)] transition-colors rounded-lg mx-1"
                      >
                        <FractalAvatar fingerprint={result.fingerprint} size={32} />
                        <div className="flex-1 min-w-0 text-left">
                          <div className="flex items-center gap-2">
                            <SafeName sanitized className="text-sm text-text-primary truncate">
                              {result.title}
                            </SafeName>
                            {result.type === "bot" ? (
                              <ReputationBadge level="bot" size="sm" />
                            ) : (
                              <Icon icon={cfg.icon} size={12} className={cfg.color} />
                            )}
                          </div>
                          <SafeText sanitized className="text-xs text-text-secondary font-mono truncate block">
                            {result.subtitle}
                          </SafeText>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
