"use client";

import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Icon } from "@shared/ui/icon";
import { Button } from "@shared/ui/button";
import { exportAll } from "@shared/lib/db-export";
import {
  Download,
  Check,
  FileJson,
  Globe,
  MessageSquare,
  Users,
  Settings,
  Image,
  ChevronRight,
  ChevronLeft,
  Loader2,
} from "lucide-react";

type ExportFormat = "json" | "html";
type ExportStep = "format" | "data" | "confirm";

interface DataCategory {
  id: string;
  label: string;
  desc: string;
  icon: typeof Settings;
  estimatedSize: string;
}

const FORMATS = [
  { id: "json" as const, label: "JSON", desc: "Машиночитаемый формат. Подходит для импорта и бэкапа.", icon: FileJson },
  { id: "html" as const, label: "HTML", desc: "Читаемый архив. Открывается в любом браузере.", icon: Globe },
];

const DATA_CATEGORIES: DataCategory[] = [
  { id: "settings", label: "Настройки", desc: "Тема, приватность, relay", icon: Settings, estimatedSize: "~2 KB" },
  { id: "contacts", label: "Контакты", desc: "Fingerprints и display names", icon: Users, estimatedSize: "~8 KB" },
  { id: "messages", label: "Сообщения", desc: "Зашифрованные метаданные чатов", icon: MessageSquare, estimatedSize: "~1 MB" },
  { id: "media", label: "Медиа-индекс", desc: "Список файлов (без содержимого)", icon: Image, estimatedSize: "~16 KB" },
];

function pluralCategories(n: number): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return `${n} категория`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return `${n} категории`;
  return `${n} категорий`;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function ExportTool() {
  const [step, setStep] = useState<ExportStep>("format");
  const [format, setFormat] = useState<ExportFormat>("json");
  const [selected, setSelected] = useState<Set<string>>(new Set(["settings", "contacts"]));
  const [exporting, setExporting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exportSize, setExportSize] = useState<string | null>(null);

  const toggleCategory = useCallback((id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleExport = useCallback(async () => {
    setExporting(true);
    setError(null);
    try {
      const payload = await exportAll(selected);
      const json = JSON.stringify(payload, null, 2);

      let content: string;
      let mimeType: string;
      let ext: string;

      if (format === "html") {
        const date = new Date(payload.exportedAt).toLocaleString();
        content = [
          "<!DOCTYPE html><html><head><meta charset=\"utf-8\"><title>Koto Export</title>",
          "<style>body{background:#0a0a0a;color:#e0e0e0;font-family:monospace;padding:2rem;max-width:900px;margin:0 auto}",
          "pre{background:#121212;padding:1rem;border-radius:4px;overflow-x:auto;white-space:pre-wrap;word-break:break-all}",
          "h1{color:#00F0FF;font-size:1.2rem}p{color:#888;font-size:0.85rem}</style></head>",
          `<body><h1>Koto Messenger — Export</h1><p>${escapeHtml(date)}</p>`,
          `<pre>${escapeHtml(json)}</pre></body></html>`,
        ].join("\n");
        mimeType = "text/html";
        ext = "html";
      } else {
        content = json;
        mimeType = "application/json";
        ext = "json";
      }

      const blob = new Blob([content], { type: mimeType });
      setExportSize(formatBytes(blob.size));
      downloadBlob(blob, `koto-export-${Date.now()}.${ext}`);
      setDone(true);
    } catch {
      setError("Ошибка экспорта данных");
    } finally {
      setExporting(false);
    }
  }, [selected, format]);

  const reset = useCallback(() => {
    setStep("format");
    setSelected(new Set(["settings", "contacts"]));
    setDone(false);
    setError(null);
    setExportSize(null);
  }, []);

  return (
    <div className="surface rounded-lg overflow-hidden">
      <div className="flex items-center gap-3 px-4 py-3 border-b border-nova-smoke/20">
        {(["format", "data", "confirm"] as const).map((s, i) => (
          <div key={s} className="flex items-center gap-2">
            {i > 0 && <div className="w-6 h-px bg-nova-smoke/30" />}
            <div
              className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-mono transition-colors ${
                step === s
                  ? "bg-[var(--accent-color)] text-white"
                  : "bg-[var(--bg-tertiary)] text-text-disabled"
              }`}
            >
              {i + 1}
            </div>
          </div>
        ))}
      </div>

      <div className="p-4">
        <AnimatePresence mode="wait">
          {step === "format" && (
            <StepWrapper key="format">
              <p className="text-xs text-text-secondary mb-3">Формат экспорта</p>
              <div className="space-y-2">
                {FORMATS.map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setFormat(f.id)}
                    className={`w-full flex items-center gap-3 p-3 rounded-lg text-left transition-colors ${
                      format === f.id
                        ? "bg-[var(--accent-color)]/10 ring-1 ring-[var(--accent-color)]/30"
                        : "surface-elevated hover:bg-[var(--bg-tertiary)]/40"
                    }`}
                  >
                    <Icon icon={f.icon} size={18} className={format === f.id ? "text-[var(--accent-color)]" : "text-text-secondary"} />
                    <div>
                      <span className="text-sm text-text-primary block">{f.label}</span>
                      <span className="text-xs text-text-disabled">{f.desc}</span>
                    </div>
                  </button>
                ))}
              </div>
              <Button variant="primary" onClick={() => setStep("data")} className="w-full mt-4 text-xs flex items-center justify-center gap-1.5">
                Далее <Icon icon={ChevronRight} size={14} />
              </Button>
            </StepWrapper>
          )}

          {step === "data" && (
            <StepWrapper key="data">
              <p className="text-xs text-text-secondary mb-3">Выберите данные</p>
              <div className="space-y-2">
                {DATA_CATEGORIES.map((cat) => {
                  const active = selected.has(cat.id);
                  return (
                    <button
                      key={cat.id}
                      onClick={() => toggleCategory(cat.id)}
                      className={`w-full flex items-center gap-3 p-3 rounded-lg text-left transition-colors ${
                        active
                          ? "bg-[var(--accent-color)]/10 ring-1 ring-[var(--accent-color)]/30"
                          : "surface-elevated hover:bg-[var(--bg-tertiary)]/40"
                      }`}
                    >
                      <div className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                        active ? "bg-[var(--accent-color)] border-[var(--accent-color)]" : "border-nova-smoke/40"
                      }`}>
                        {active && <Icon icon={Check} size={10} className="text-white" />}
                      </div>
                      <Icon icon={cat.icon} size={16} className="text-text-secondary shrink-0" />
                      <div className="flex-1 min-w-0">
                        <span className="text-sm text-text-primary block">{cat.label}</span>
                        <span className="text-xs text-text-disabled">{cat.desc}</span>
                      </div>
                      <span className="text-xs text-text-disabled font-mono shrink-0">{cat.estimatedSize}</span>
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-2 mt-4">
                <Button variant="ghost" onClick={() => setStep("format")} className="text-xs flex items-center gap-1">
                  <Icon icon={ChevronLeft} size={14} /> Назад
                </Button>
                <Button
                  variant="primary"
                  onClick={() => setStep("confirm")}
                  disabled={selected.size === 0}
                  className="flex-1 text-xs flex items-center justify-center gap-1.5"
                >
                  Далее <Icon icon={ChevronRight} size={14} />
                </Button>
              </div>
            </StepWrapper>
          )}

          {step === "confirm" && (
            <StepWrapper key="confirm">
              {done ? (
                <div className="flex flex-col items-center py-6">
                  <div className="w-12 h-12 rounded-full bg-nova-mint/10 flex items-center justify-center mb-3">
                    <Icon icon={Check} size={20} className="text-nova-mint" />
                  </div>
                  <span className="text-sm text-text-primary mb-1">Экспорт завершён</span>
                  <span className="text-xs text-text-disabled mb-4">
                    {pluralCategories(selected.size)} · {format.toUpperCase()}
                    {exportSize && ` · ${exportSize}`}
                  </span>
                  <Button variant="secondary" onClick={reset} className="text-xs">
                    Экспортировать ещё
                  </Button>
                </div>
              ) : (
                <>
                  <p className="text-xs text-text-secondary mb-3">Подтверждение</p>
                  <div className="surface-elevated rounded-lg p-3 space-y-2 mb-4">
                    <div className="flex justify-between text-xs">
                      <span className="text-text-disabled">Формат</span>
                      <span className="text-text-primary font-mono">{format.toUpperCase()}</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-text-disabled">Категории</span>
                      <span className="text-text-primary">{selected.size} из {DATA_CATEGORIES.length}</span>
                    </div>
                    <div className="flex flex-wrap gap-1 pt-1">
                      {DATA_CATEGORIES.filter((c) => selected.has(c.id)).map((c) => (
                        <span key={c.id} className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-tertiary)] text-text-secondary">
                          {c.label}
                        </span>
                      ))}
                    </div>
                  </div>
                  {error && (
                    <p className="text-xs text-nova-red mb-3">{error}</p>
                  )}
                  <div className="flex gap-2">
                    <Button variant="ghost" onClick={() => setStep("data")} className="text-xs flex items-center gap-1">
                      <Icon icon={ChevronLeft} size={14} /> Назад
                    </Button>
                    <Button
                      variant="primary"
                      onClick={handleExport}
                      disabled={exporting}
                      className="flex-1 text-xs flex items-center justify-center gap-1.5"
                    >
                      {exporting ? (
                        <><Icon icon={Loader2} size={14} className="animate-spin" /> Экспорт...</>
                      ) : (
                        <><Icon icon={Download} size={14} /> Экспортировать</>
                      )}
                    </Button>
                  </div>
                </>
              )}
            </StepWrapper>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

function StepWrapper({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      transition={{ duration: 0.15 }}
    >
      {children}
    </motion.div>
  );
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
