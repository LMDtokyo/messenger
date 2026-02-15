"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Icon } from "@shared/ui/icon";
import {
  X,
  Image,
  FileText,
  Link2,
  Music,
  Film,
  Lock,
  Download,
  ExternalLink,
} from "lucide-react";

type FileCategory = "media" | "docs" | "links" | "audio";

interface SharedFile {
  id: string;
  category: FileCategory;
  name: string;
  size: string;
  timestamp: number;
  sender: string;
}

const MOCK_FILES: SharedFile[] = [
  { id: "f1", category: "media", name: "photo_2025_01.enc", size: "2.4 MB", timestamp: Date.now() - 86400_000, sender: "Alice" },
  { id: "f2", category: "media", name: "screenshot_nova.enc", size: "1.1 MB", timestamp: Date.now() - 172800_000, sender: "You" },
  { id: "f3", category: "docs", name: "whitepaper_v2.pdf.enc", size: "840 KB", timestamp: Date.now() - 259200_000, sender: "Alice" },
  { id: "f4", category: "docs", name: "protocol_spec.md.enc", size: "52 KB", timestamp: Date.now() - 345600_000, sender: "Alice" },
  { id: "f5", category: "links", name: "https://nova.example/docs", size: "", timestamp: Date.now() - 432000_000, sender: "You" },
  { id: "f6", category: "links", name: "https://signal.org/protocol", size: "", timestamp: Date.now() - 518400_000, sender: "Alice" },
  { id: "f7", category: "audio", name: "voice_msg_12.ogg.enc", size: "320 KB", timestamp: Date.now() - 604800_000, sender: "Alice" },
  { id: "f8", category: "media", name: "video_call_rec.enc", size: "18.2 MB", timestamp: Date.now() - 691200_000, sender: "You" },
];

const TABS: { key: FileCategory; label: string; icon: typeof Image }[] = [
  { key: "media", label: "Медиа", icon: Image },
  { key: "docs", label: "Документы", icon: FileText },
  { key: "links", label: "Ссылки", icon: Link2 },
  { key: "audio", label: "Аудио", icon: Music },
];

interface FileBrowserProps {
  open: boolean;
  onClose: () => void;
}

export function FileBrowser({ open, onClose }: FileBrowserProps) {
  const [tab, setTab] = useState<FileCategory>("media");

  const filtered = MOCK_FILES.filter((f) => f.category === tab);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ x: "100%" }}
          animate={{ x: 0 }}
          exit={{ x: "100%" }}
          transition={{ type: "spring", damping: 25, stiffness: 250 }}
          className="fixed right-0 top-0 bottom-0 w-full max-w-sm z-[55] flex flex-col
                     bg-[var(--bg-secondary)] shadow-2xl"
          style={{ boxShadow: "-1px 0 0 var(--border-primary), var(--shadow-lg)" }}
        >
          <header className="h-14 px-4 flex items-center justify-between shrink-0">
            <span className="text-sm font-medium text-text-primary">Вложения</span>
            <button
              onClick={onClose}
              className="p-1.5 rounded hover:bg-[var(--bg-tertiary)] transition-colors"
            >
              <Icon icon={X} size={16} className="text-text-secondary" />
            </button>
          </header>

          <div
            className="flex"
            style={{ boxShadow: "0 1px 0 var(--border-primary)" }}
          >
            {TABS.map((t) => (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={`flex-1 flex items-center justify-center gap-1.5 py-3 text-xs transition-colors relative ${
                  tab === t.key ? "text-[var(--accent-color)]" : "text-text-secondary hover:text-text-primary"
                }`}
              >
                <Icon icon={t.icon} size={14} />
                {t.label}
                {tab === t.key && (
                  <motion.div
                    layoutId="file-tab"
                    className="absolute bottom-0 left-0 right-0 h-0.5 bg-[var(--accent-color)]"
                  />
                )}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-48 gap-2">
                <Icon icon={Lock} size={24} className="text-text-disabled" />
                <span className="text-xs text-text-disabled">Нет файлов</span>
              </div>
            ) : (
              <div className="p-3 space-y-1">
                <AnimatePresence mode="wait">
                  {filtered.map((file, i) => (
                    <FileRow key={file.id} file={file} index={i} />
                  ))}
                </AnimatePresence>
              </div>
            )}
          </div>

          <footer
            className="px-4 py-3 flex items-center gap-2"
            style={{ boxShadow: "0 -1px 0 var(--border-primary)" }}
          >
            <Icon icon={Lock} size={12} className="text-nova-mint shrink-0" />
            <span className="text-xs text-text-disabled">
              Все файлы зашифрованы E2E
            </span>
          </footer>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function FileRow({ file, index }: { file: SharedFile; index: number }) {
  const time = new Date(file.timestamp).toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "short",
  });

  const iconMap: Record<FileCategory, typeof Image> = {
    media: file.name.includes("video") ? Film : Image,
    docs: FileText,
    links: ExternalLink,
    audio: Music,
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.04 }}
      className="flex items-center gap-3 p-2.5 rounded hover:bg-[var(--bg-tertiary)]/40 transition-colors group"
    >
      <div className="w-9 h-9 rounded bg-[var(--bg-secondary)] flex items-center justify-center shrink-0">
        <Icon icon={iconMap[file.category]} size={16} className="text-text-secondary" />
      </div>
      <div className="flex-1 min-w-0">
        <span className="text-sm text-text-primary truncate block">{file.name}</span>
        <div className="flex items-center gap-2 text-xs text-text-disabled">
          <span>{file.sender}</span>
          <span>·</span>
          <span>{time}</span>
          {file.size && (
            <>
              <span>·</span>
              <span>{file.size}</span>
            </>
          )}
        </div>
      </div>
      {file.category !== "links" && (
        <button className="p-1.5 rounded opacity-0 group-hover:opacity-100 hover:bg-[var(--bg-tertiary)] transition-all">
          <Icon icon={Download} size={14} className="text-text-secondary" />
        </button>
      )}
    </motion.div>
  );
}
