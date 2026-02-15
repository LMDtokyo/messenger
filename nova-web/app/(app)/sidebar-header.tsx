"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import { Icon } from "@shared/ui/icon";
import { UserAvatar } from "@shared/ui/user-avatar";
import { Search, X, SquarePen, UserPlus, Users } from "lucide-react";
import { useAuthStore } from "@shared/stores/auth-store";
import { useSettingsStore } from "@shared/stores/settings-store";
import { useReputationStore } from "@shared/stores/reputation-store";
import { ReputationBadge } from "@shared/ui/reputation-badge";
import { NovaLogo } from "../nova-logo";
import { ORGANIC_SPRING, PRESS_TAP } from "@shared/config/motion";

interface HeaderProps {
  query: string;
  setQuery: (q: string) => void;
  collapsed?: boolean;
  onSearchOpen: () => void;
  onAddContact: () => void;
  onCreateGroup: () => void;
  onCloseMobile: () => void;
}

export function SidebarHeader({
  query, setQuery, collapsed, onSearchOpen, onAddContact, onCreateGroup, onCloseMobile,
}: HeaderProps) {
  const fingerprint = useAuthStore((s) => s.fingerprint) ?? "";
  const displayName = useSettingsStore((s) => s.displayName);
  const statusEmoji = useSettingsStore((s) => s.statusEmoji);
  const statusText = useSettingsStore((s) => s.statusText);
  const { level, credits } = useReputationStore();

  const [composeOpen, setComposeOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!composeOpen) return;
    const handle = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setComposeOpen(false);
      }
    };
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [composeOpen]);

  if (collapsed) {
    return (
      <div className="shrink-0 flex flex-col items-center gap-2 py-3">
        <button
          onClick={onSearchOpen}
          className="w-10 h-10 rounded-xl bg-[var(--bg-tertiary)] flex items-center justify-center
                     hover:bg-[var(--bg-elevated)] transition-colors"
        >
          <Icon icon={Search} size={18} className="text-text-secondary" />
        </button>
      </div>
    );
  }

  return (
    <div className="shrink-0">
      <div className="hidden md:flex items-center gap-3 h-14 px-4">
        <Link href="/profile" onClick={onCloseMobile} className="shrink-0">
          <UserAvatar size={32} />
        </Link>
        <Link href="/profile" onClick={onCloseMobile} className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <NovaLogo size={14} />
            <span className="text-xs font-medium text-text-primary truncate">
              {displayName || fingerprint.slice(0, 8)}
            </span>
          </div>
          {(statusEmoji || statusText) ? (
            <div className="flex items-center gap-1 mt-0.5 min-w-0">
              {statusEmoji && <span className="text-xs shrink-0">{statusEmoji}</span>}
              {statusText && (
                <span className="text-xs text-text-disabled truncate">{statusText}</span>
              )}
            </div>
          ) : (
            <div className="mt-0.5">
              <ReputationBadge level={level} credits={credits} />
            </div>
          )}
        </Link>
        <button
          onClick={onAddContact}
          className="p-1.5 rounded-xl hover:bg-[var(--bg-tertiary)] transition-colors"
          title="Добавить контакт"
        >
          <Icon icon={UserPlus} size={18} className="text-text-secondary" />
        </button>
        <button
          onClick={onCreateGroup}
          className="p-1.5 rounded-xl hover:bg-[var(--bg-tertiary)] transition-colors"
          title="Создать группу"
        >
          <Icon icon={Users} size={18} className="text-text-secondary" />
        </button>
      </div>

      <div className="flex md:hidden items-center gap-2 px-3 pt-3 pb-1">
        <button
          onClick={onCloseMobile}
          className="p-1.5 rounded-xl hover:bg-[var(--bg-tertiary)] transition-colors"
        >
          <Icon icon={X} size={18} className="text-text-secondary" />
        </button>
        <div className="flex-1 relative">
          <SearchInput query={query} setQuery={setQuery} onSearchOpen={onSearchOpen} />
        </div>
        <ComposeButton
          dropdownRef={dropdownRef}
          composeOpen={composeOpen}
          setComposeOpen={setComposeOpen}
          onAddContact={onAddContact}
          onCreateGroup={onCreateGroup}
        />
      </div>

      <div className="hidden md:block px-3 py-2">
        <SearchInput query={query} setQuery={setQuery} onSearchOpen={onSearchOpen} />
      </div>
    </div>
  );
}

function SearchInput({ query, setQuery, onSearchOpen }: {
  query: string;
  setQuery: (q: string) => void;
  onSearchOpen: () => void;
}) {
  return (
    <div className="relative">
      <Icon
        icon={Search}
        size={14}
        className="absolute left-3 top-1/2 -translate-y-1/2 text-text-disabled pointer-events-none"
      />
      <input
        type="search"
        autoComplete="off"
        spellCheck={false}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.stopPropagation();
            setQuery("");
            (e.target as HTMLInputElement).blur();
          }
        }}
        onFocus={() => { if (!query) onSearchOpen(); }}
        placeholder="Найти..."
        className="w-full bg-[var(--bg-tertiary)] border-none rounded-xl pl-8 pr-3 py-2
                   text-sm text-text-primary placeholder:text-text-disabled
                   focus:outline-none focus:ring-1 focus:ring-[var(--accent-color)]/30
                   transition-colors"
      />
    </div>
  );
}

function ComposeButton({ dropdownRef, composeOpen, setComposeOpen, onAddContact, onCreateGroup }: {
  dropdownRef: React.RefObject<HTMLDivElement | null>;
  composeOpen: boolean;
  setComposeOpen: (v: boolean | ((prev: boolean) => boolean)) => void;
  onAddContact: () => void;
  onCreateGroup: () => void;
}) {
  return (
    <div className="relative" ref={dropdownRef}>
      <motion.button
        whileTap={PRESS_TAP}
        transition={ORGANIC_SPRING}
        onClick={() => setComposeOpen((v) => !v)}
        className="w-9 h-9 rounded-xl bg-[var(--accent-color)] flex items-center justify-center shrink-0"
      >
        <Icon icon={SquarePen} size={16} className="text-white" />
      </motion.button>

      <AnimatePresence>
        {composeOpen && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: -4 }}
            transition={ORGANIC_SPRING}
            className="absolute right-0 top-full mt-1 z-50 w-48 py-1
                       bg-[var(--bg-elevated)] rounded-2xl shadow-lg"
            style={{ boxShadow: "var(--shadow-lg)" }}
          >
            <button
              onClick={() => { setComposeOpen(false); onAddContact(); }}
              className="flex items-center gap-2 w-full px-3 py-2 text-sm text-text-primary
                         hover:bg-[var(--accent-color-10)] transition-colors rounded-xl mx-0"
            >
              <Icon icon={UserPlus} size={16} className="text-text-secondary" />
              Добавить контакт
            </button>
            <button
              onClick={() => { setComposeOpen(false); onCreateGroup(); }}
              className="flex items-center gap-2 w-full px-3 py-2 text-sm text-text-primary
                         hover:bg-[var(--accent-color-10)] transition-colors rounded-xl mx-0"
            >
              <Icon icon={Users} size={16} className="text-text-secondary" />
              Создать группу
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
