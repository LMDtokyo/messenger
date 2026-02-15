"use client";

import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Icon } from "@shared/ui/icon";
import { Lightbox } from "./lightbox";
import { X, Lock, Image, Video, FileText } from "lucide-react";

type MediaType = "image" | "video" | "file";

interface MediaItem {
  id: string;
  type: MediaType;
  placeholder: string;
  timestamp: number;
  sender: string;
}

const MOCK_MEDIA: MediaItem[] = [
  ...Array.from({ length: 8 }, (_, i) => ({
    id: `img-${i}`,
    type: "image" as const,
    placeholder: `photo_${i + 1}.enc`,
    timestamp: Date.now() - (i + 1) * 86_400_000,
    sender: i % 2 === 0 ? "Alice" : "Bob",
  })),
  ...Array.from({ length: 3 }, (_, i) => ({
    id: `vid-${i}`,
    type: "video" as const,
    placeholder: `video_${i + 1}.enc`,
    timestamp: Date.now() - (i + 9) * 86_400_000,
    sender: i % 2 === 0 ? "Alice" : "Bob",
  })),
  { id: "file-0", type: "file", placeholder: "document.enc", timestamp: Date.now() - 13 * 86_400_000, sender: "Alice" },
];

type Filter = "all" | "image" | "video" | "file";

const FILTERS: { id: Filter; label: string; icon: typeof Image }[] = [
  { id: "all", label: "Все", icon: Image },
  { id: "image", label: "Фото", icon: Image },
  { id: "video", label: "Видео", icon: Video },
  { id: "file", label: "Файлы", icon: FileText },
];

interface MediaGalleryProps {
  open: boolean;
  onClose: () => void;
  chatId: string;
}

export function MediaGallery({ open, onClose }: MediaGalleryProps) {
  const [lightboxIndex, setLightboxIndex] = useState(-1);
  const [filter, setFilter] = useState<Filter>("all");

  const filtered = useMemo(
    () => filter === "all" ? MOCK_MEDIA : MOCK_MEDIA.filter((m) => m.type === filter),
    [filter]
  );

  const lightboxItems = useMemo(
    () => filtered.filter((m): m is MediaItem & { type: "image" | "video" } => m.type !== "file"),
    [filtered]
  );

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0, y: "100%" }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: "100%" }}
          transition={{ duration: 0.25, ease: "easeOut" }}
          className="fixed inset-0 z-[55] flex flex-col bg-[var(--bg-secondary)]"
        >
          <header
            className="h-14 px-4 flex items-center justify-between shrink-0"
            style={{ boxShadow: "0 1px 0 var(--border-primary)" }}
          >
            <div className="flex items-center gap-2">
              <Icon icon={Image} size={16} className="text-text-secondary" />
              <span className="text-sm font-medium text-text-primary">Медиа</span>
              <span className="text-xs text-text-disabled font-mono">
                {filtered.length}
              </span>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded hover:bg-[var(--bg-tertiary)] transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center"
            >
              <Icon icon={X} size={16} className="text-text-secondary" />
            </button>
          </header>

          <div className="flex items-center gap-2 px-4 py-2 shrink-0">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                onClick={() => setFilter(f.id)}
                className={`flex items-center gap-1.5 px-3 min-h-[36px] rounded-full text-xs transition-colors ${
                  filter === f.id
                    ? "bg-[var(--accent-color)]/15 text-[var(--accent-color)]"
                    : "text-text-secondary hover:bg-[var(--bg-tertiary)]/30"
                }`}
              >
                <Icon icon={f.icon} size={12} />
                {f.label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3">
            {filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20">
                <Icon icon={Lock} size={32} className="text-text-disabled mb-3" />
                <span className="text-sm text-text-disabled">Нет медиа</span>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-1">
                {filtered.map((item) => {
                  const lightboxIdx = lightboxItems.findIndex((li) => li.id === item.id);
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        if (item.type !== "file" && lightboxIdx >= 0) {
                          setLightboxIndex(lightboxIdx);
                        }
                      }}
                      className="aspect-square bg-[var(--bg-tertiary)] rounded flex flex-col items-center justify-center
                                 hover:bg-[var(--bg-tertiary)]/70 transition-colors relative"
                    >
                      <Icon icon={Lock} size={16} className="text-text-disabled mb-1" />
                      <span className="text-[10px] text-text-disabled truncate max-w-[80%]">
                        {item.placeholder}
                      </span>
                      {item.type === "video" && (
                        <span className="absolute top-1 right-1 text-[9px] px-1 py-0.5 rounded bg-[var(--bg-primary)]/60 text-text-disabled">
                          VID
                        </span>
                      )}
                      {item.type === "file" && (
                        <span className="absolute top-1 right-1 text-[9px] px-1 py-0.5 rounded bg-[var(--bg-primary)]/60 text-text-disabled">
                          FILE
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <Lightbox
            items={lightboxItems}
            initialIndex={lightboxIndex >= 0 ? lightboxIndex : 0}
            open={lightboxIndex >= 0}
            onClose={() => setLightboxIndex(-1)}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
