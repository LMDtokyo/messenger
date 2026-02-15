"use client";

import { useState, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Icon } from "@shared/ui/icon";
import {
  X,
  ChevronLeft,
  ChevronRight,
  Download,
  ZoomIn,
  ZoomOut,
  Lock,
} from "lucide-react";

interface MediaItem {
  id: string;
  type: "image" | "video";
  placeholder: string;
  timestamp: number;
  sender: string;
}

interface LightboxProps {
  items: MediaItem[];
  initialIndex: number;
  open: boolean;
  onClose: () => void;
}

export function Lightbox({ items, initialIndex, open, onClose }: LightboxProps) {
  const [index, setIndex] = useState(initialIndex);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    if (open) setIndex(initialIndex);
  }, [open, initialIndex]);

  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") prev();
      if (e.key === "ArrowRight") next();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const prev = useCallback(() => {
    setIndex((i) => (i > 0 ? i - 1 : items.length - 1));
    setZoom(1);
  }, [items.length]);

  const next = useCallback(() => {
    setIndex((i) => (i < items.length - 1 ? i + 1 : 0));
    setZoom(1);
  }, [items.length]);

  const current = items[index];
  if (!current) return null;

  const time = new Date(current.timestamp).toLocaleString("ru-RU", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[70] flex flex-col bg-[var(--bg-primary)]/98"
        >
          <header className="h-12 px-4 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <span className="text-sm text-text-primary">{current.sender}</span>
              <span className="text-xs text-text-secondary">{time}</span>
              <div className="flex items-center gap-1 px-2 py-0.5 rounded bg-nova-mint/10">
                <Icon icon={Lock} size={10} className="text-nova-mint" />
                <span className="text-xs text-nova-mint">E2E</span>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setZoom((z) => Math.min(z + 0.5, 3))}
                className="p-2 rounded hover:bg-[var(--bg-tertiary)] transition-colors"
              >
                <Icon icon={ZoomIn} size={16} className="text-text-secondary" />
              </button>
              <button
                onClick={() => setZoom((z) => Math.max(z - 0.5, 0.5))}
                className="p-2 rounded hover:bg-[var(--bg-tertiary)] transition-colors"
              >
                <Icon icon={ZoomOut} size={16} className="text-text-secondary" />
              </button>
              <button className="p-2 rounded hover:bg-[var(--bg-tertiary)] transition-colors">
                <Icon icon={Download} size={16} className="text-text-secondary" />
              </button>
              <button
                onClick={onClose}
                className="p-2 rounded hover:bg-[var(--bg-tertiary)] transition-colors ml-2"
              >
                <Icon icon={X} size={16} className="text-text-secondary" />
              </button>
            </div>
          </header>

          <div className="flex-1 flex items-center justify-center relative overflow-hidden">
            {items.length > 1 && (
              <button
                onClick={prev}
                className="absolute left-4 z-10 p-2 rounded-full bg-[var(--bg-tertiary)]/80 hover:bg-[var(--bg-tertiary)] transition-colors"
              >
                <Icon icon={ChevronLeft} size={20} className="text-text-primary" />
              </button>
            )}

            <AnimatePresence mode="wait">
              <motion.div
                key={current.id}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: zoom }}
                exit={{ opacity: 0, scale: 0.95 }}
                transition={{ duration: 0.2 }}
                className="w-[60vw] max-w-2xl aspect-[4/3] bg-[var(--bg-secondary)] rounded-lg
                           flex flex-col items-center justify-center border border-nova-smoke/30"
              >
                <Icon icon={Lock} size={32} className="text-text-disabled mb-3" />
                <span className="text-sm text-text-disabled">{current.placeholder}</span>
                <span className="text-xs text-text-disabled mt-1">
                  {current.type === "video" ? "Encrypted Video" : "Encrypted Image"}
                </span>
              </motion.div>
            </AnimatePresence>

            {items.length > 1 && (
              <button
                onClick={next}
                className="absolute right-4 z-10 p-2 rounded-full bg-[var(--bg-tertiary)]/80 hover:bg-[var(--bg-tertiary)] transition-colors"
              >
                <Icon icon={ChevronRight} size={20} className="text-text-primary" />
              </button>
            )}
          </div>

          <footer className="h-10 flex items-center justify-center text-xs text-text-disabled shrink-0">
            {index + 1} / {items.length}
          </footer>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
