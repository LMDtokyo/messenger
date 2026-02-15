"use client";

import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@shared/ui/icon";
import { FractalAvatar } from "@shared/ui/fractal-avatar";
import { MobileHeader } from "@shared/ui/mobile-header";
import { AddContactModal } from "@features/search/add-contact-modal";
import { useBackSwipe } from "@shared/hooks/use-back-swipe";
import { useContactsStore } from "@shared/stores/contacts-store";
import { useChatStore } from "@shared/stores/chat-store";
import { chatHref } from "@shared/stores/chat-helpers";
import { SafeName } from "@shared/ui/safe-text";
import {
  Search,
  Fingerprint,
  MessageSquare,
  Users,
  UserPlus,
  X,
} from "lucide-react";

interface SearchResult {
  type: "contact" | "group" | "message";
  id: string;
  fingerprint: string;
  title: string;
  subtitle: string;
}

const TYPE_CONFIG = {
  contact: { icon: Fingerprint, color: "text-[var(--accent-color)]", label: "Контакты" },
  group: { icon: Users, color: "text-nova-mint", label: "Группы" },
  message: { icon: MessageSquare, color: "text-text-secondary", label: "Сообщения" },
} as const;

type Tab = "contact" | "group" | "message";

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<Tab>("contact");
  const [addContactOpen, setAddContactOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  useBackSwipe("/chat");

  const contacts = useContactsStore((s) => s.contacts);
  const isLoaded = useContactsStore((s) => s.isLoaded);
  const loadContacts = useContactsStore((s) => s.loadContacts);
  const addContact = useContactsStore((s) => s.addContact);
  const chatPreviews = useChatStore((s) => s.chatPreviews);
  const messages = useChatStore((s) => s.messages);

  useEffect(() => {
    if (!isLoaded) loadContacts();
  }, [isLoaded, loadContacts]);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const contactResults = useMemo<SearchResult[]>(() => {
    return Array.from(contacts.values()).map((c) => ({
      type: "contact" as const,
      id: c.fingerprint,
      fingerprint: c.fingerprint,
      title: c.displayName || c.fingerprint.slice(0, 8),
      subtitle: c.fingerprint,
    }));
  }, [contacts]);

  const groupResults = useMemo<SearchResult[]>(() => {
    return chatPreviews
      .filter((p) => p.chatId.startsWith("grp_"))
      .map((p) => ({
        type: "group" as const,
        id: p.chatId,
        fingerprint: p.fingerprint || p.chatId,
        title: p.displayName,
        subtitle: "",
      }));
  }, [chatPreviews]);

  const messageResults = useMemo<SearchResult[]>(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const results: SearchResult[] = [];
    for (const [chatId, msgs] of messages) {
      for (const m of msgs) {
        if (m.content?.toLowerCase().includes(q)) {
          const contact = contacts.get(m.senderFingerprint.toLowerCase());
          results.push({
            type: "message",
            id: chatId,
            fingerprint: m.senderFingerprint,
            title: contact?.displayName || m.senderFingerprint.slice(0, 8),
            subtitle: m.content.length > 80 ? m.content.slice(0, 80) + "..." : m.content,
          });
          if (results.length >= 50) break;
        }
      }
      if (results.length >= 50) break;
    }
    return results;
  }, [query, messages, contacts]);

  const allResults = useMemo(() => {
    const map: Record<Tab, SearchResult[]> = {
      contact: contactResults,
      group: groupResults,
      message: messageResults,
    };
    return map;
  }, [contactResults, groupResults, messageResults]);

  const filtered = useMemo(() => {
    const items = allResults[tab];
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.subtitle.toLowerCase().includes(q) ||
        r.fingerprint.toLowerCase().includes(q)
    );
  }, [allResults, tab, query]);

  const handleSelect = useCallback(
    (result: SearchResult) => {
      router.push(chatHref(result.id));
    },
    [router]
  );

  const handleAddContact = useCallback(
    (fp: string) => {
      addContact({
        fingerprint: fp,
        displayName: "",
        publicKey: "",
        addedAt: Date.now(),
        verified: false,
      });
      router.push(chatHref(fp));
    },
    [addContact, router]
  );

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
      <MobileHeader title="Поиск" />

      <div className="px-4 py-3 shrink-0">
        <div className="relative">
          <Icon
            icon={Search}
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-text-disabled"
          />
          <input
            ref={inputRef}
            type="search"
            name="nova-search-page"
            autoComplete="off"
            spellCheck={false}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Поиск по отпечатку, имени..."
            className="w-full bg-[var(--bg-tertiary)]/50 border-none rounded pl-8 pr-8 py-2
                       text-sm text-text-primary placeholder:text-text-disabled
                       focus:outline-none focus:ring-1 focus:ring-[var(--accent-color)]/30
                       focus:bg-[var(--bg-tertiary)] transition-colors"
          />
          {query && (
            <button
              onClick={() => setQuery("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded hover:bg-nova-smoke/20 transition-colors"
            >
              <Icon icon={X} size={14} className="text-text-secondary" />
            </button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 px-4 pb-2 shrink-0">
        {(["contact", "group", "message"] as const).map((t) => {
          const cfg = TYPE_CONFIG[t];
          const count = t === "message"
            ? (query.trim() ? allResults[t].length : 0)
            : (query.trim()
              ? allResults[t].filter(
                  (r) =>
                    r.title.toLowerCase().includes(query.toLowerCase()) ||
                    r.subtitle.toLowerCase().includes(query.toLowerCase())
                ).length
              : allResults[t].length);

          return (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`flex items-center gap-1.5 px-3 min-h-[44px] rounded-full text-xs transition-colors ${
                tab === t
                  ? "bg-[var(--accent-color)]/15 text-[var(--accent-color)]"
                  : "text-text-secondary hover:bg-[var(--bg-tertiary)]/30"
              }`}
            >
              <Icon icon={cfg.icon} size={14} />
              {cfg.label}
              <span className="text-[10px] opacity-60">{count}</span>
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center px-4">
            <Icon icon={Search} size={32} className="text-text-disabled mb-3" />
            <span className="text-sm text-text-disabled">
              {tab === "message" && !query.trim()
                ? "Введите текст для поиска по сообщениям"
                : query.trim() ? `Нет результатов для "${query}"` : "Нет данных"}
            </span>
          </div>
        ) : (
          <div>
            {filtered.map((result, idx) => {
              const cfg = TYPE_CONFIG[result.type];
              return (
                <button
                  key={`${result.type}-${result.id}-${idx}`}
                  onClick={() => handleSelect(result)}
                  className="w-full flex items-center gap-3 px-4 py-3 hover:bg-[var(--bg-tertiary)]/40 transition-colors"
                >
                  <FractalAvatar fingerprint={result.fingerprint} size={40} />
                  <div className="flex-1 min-w-0 text-left">
                    <div className="flex items-center gap-2">
                      <SafeName sanitized className="text-sm text-text-primary truncate" fallback={result.fingerprint.slice(0, 8)}>
                        {result.title}
                      </SafeName>
                      <Icon icon={cfg.icon} size={12} className={cfg.color} />
                    </div>
                    <span className="text-xs text-text-secondary font-mono truncate block">
                      {result.subtitle}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="px-4 py-3 shrink-0" style={{ boxShadow: "0 -1px 0 var(--border-primary)" }}>
        <button
          onClick={() => setAddContactOpen(true)}
          className="w-full flex items-center justify-center gap-2 min-h-[44px] rounded-lg
                     bg-[var(--accent-color)]/10 text-[var(--accent-color)] text-sm
                     hover:bg-[var(--accent-color)]/20 transition-colors"
        >
          <Icon icon={UserPlus} size={16} />
          Добавить контакт
        </button>
      </div>

      <AddContactModal
        open={addContactOpen}
        onClose={() => setAddContactOpen(false)}
        onAdd={handleAddContact}
      />
    </div>
  );
}
