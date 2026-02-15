"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Icon } from "@shared/ui/icon";
import { Bookmark, Copy, Trash2, Reply, Check } from "lucide-react";

interface Position {
  x: number;
  y: number;
}

interface MessageContextMenuProps {
  position: Position | null;
  onClose: () => void;
  onForwardToSaved: () => void;
  onCopy: () => void;
  onReply: () => void;
  onDelete: () => void;
  isOwn: boolean;
}

export function MessageContextMenu({
  position,
  onClose,
  onForwardToSaved,
  onCopy,
  onReply,
  onDelete,
  isOwn,
}: MessageContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [copied, setCopied] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!position) return;
    const handler = (e: MouseEvent | TouchEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener("mousedown", handler);
    document.addEventListener("touchstart", handler);
    return () => {
      document.removeEventListener("mousedown", handler);
      document.removeEventListener("touchstart", handler);
    };
  }, [position, onClose]);

  useEffect(() => {
    if (!position) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [position, onClose]);

  const handleCopy = useCallback(() => {
    onCopy();
    setCopied(true);
    setTimeout(() => {
      setCopied(false);
      onClose();
    }, 600);
  }, [onCopy, onClose]);

  const handleSave = useCallback(() => {
    onForwardToSaved();
    setSaved(true);
    setTimeout(() => {
      setSaved(false);
      onClose();
    }, 600);
  }, [onForwardToSaved, onClose]);

  const style = position
    ? { left: Math.min(position.x, window.innerWidth - 180), top: Math.min(position.y, window.innerHeight - 200) }
    : undefined;

  return (
    <AnimatePresence>
      {position && (
        <motion.div
          ref={menuRef}
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.9 }}
          transition={{ duration: 0.1 }}
          className="fixed z-50 min-w-[160px] py-1 surface-elevated rounded-lg shadow-2xl"
          style={style}
        >
          <ContextItem
            icon={saved ? Check : Bookmark}
            label={saved ? "Сохранено" : "В Избранное"}
            onClick={handleSave}
            accent
          />
          <ContextItem
            icon={copied ? Check : Copy}
            label={copied ? "Скопировано" : "Копировать"}
            onClick={handleCopy}
          />
          <ContextItem
            icon={Reply}
            label="Ответить"
            onClick={() => { onReply(); onClose(); }}
          />
          {isOwn && (
            <>
              <div className="my-1 mx-2 h-px bg-nova-smoke/20" />
              <ContextItem
                icon={Trash2}
                label="Удалить"
                onClick={() => { onDelete(); onClose(); }}
                danger
              />
            </>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function ContextItem({
  icon: ItemIcon,
  label,
  onClick,
  accent,
  danger,
}: {
  icon: typeof Copy;
  label: string;
  onClick: () => void;
  accent?: boolean;
  danger?: boolean;
}) {
  const color = danger
    ? "text-nova-red hover:bg-nova-red/10"
    : accent
      ? "text-[var(--accent-color)] hover:bg-[var(--accent-color)]/10"
      : "text-text-secondary hover:bg-[var(--bg-tertiary)]/60";

  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs transition-colors ${color}`}
    >
      <Icon icon={ItemIcon} size={14} />
      {label}
    </button>
  );
}
