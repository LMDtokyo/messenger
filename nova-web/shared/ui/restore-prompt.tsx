"use client";

import { useBackupStore } from "@shared/stores/backup-store";
import { Modal } from "./modal";
import { Button } from "./button";
import { Icon } from "./icon";
import { Cloud, Loader2 } from "lucide-react";

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

function formatDate(ts: number): string {
  return new Date(ts * 1000).toLocaleDateString("ru-RU", {
    day: "numeric", month: "short", year: "numeric",
  });
}

const PHASE_LABELS: Record<string, string> = {
  downloading: "Скачивание...",
  decrypting: "Расшифровка...",
  importing: "Импорт данных...",
  done: "Готово!",
};

export function RestorePrompt() {
  const pending = useBackupStore((s) => s.pendingRestore);
  const isRestoring = useBackupStore((s) => s.isRestoring);
  const progressPhase = useBackupStore((s) => s.progressPhase);
  const progressPercent = useBackupStore((s) => s.progressPercent);
  const error = useBackupStore((s) => s.error);
  const restore = useBackupStore((s) => s.restoreFromBackup);
  const dismiss = useBackupStore((s) => s.dismissRestore);

  if (!pending) return null;

  return (
    <Modal open={!!pending} onClose={dismiss} title="Найден бэкап">
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-nova-cyan/10 flex items-center justify-center shrink-0">
            <Icon icon={Cloud} size={20} className="text-nova-cyan" />
          </div>
          <div className="text-sm text-text-secondary">
            <p>
              Бэкап от <strong className="text-text-primary">{formatDate(pending.createdAt)}</strong>
              {pending.sizeBytes > 0 && <span className="text-text-disabled ml-1">({formatSize(pending.sizeBytes)})</span>}
            </p>
            <p className="mt-1">Восстановить историю чатов на это устройство?</p>
          </div>
        </div>

        {isRestoring && progressPhase && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-text-secondary">{PHASE_LABELS[progressPhase] ?? progressPhase}</span>
              <span className="text-text-disabled font-mono">{progressPercent}%</span>
            </div>
            <div className="h-1 bg-nova-obsidian rounded-full overflow-hidden">
              <div
                className="h-full bg-nova-cyan transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}

        {error && (
          <div className="text-xs text-nova-amber bg-nova-amber/10 rounded px-3 py-2">{error}</div>
        )}

        <div className="flex gap-3">
          <Button
            onClick={restore}
            disabled={isRestoring}
            className="flex-1 text-xs flex items-center justify-center gap-2"
          >
            {isRestoring && <Icon icon={Loader2} size={14} className="animate-spin" />}
            {isRestoring ? "Восстановление..." : "Восстановить"}
          </Button>
          <Button
            onClick={dismiss}
            variant="secondary"
            disabled={isRestoring}
            className="flex-1 text-xs"
          >
            Начать с нуля
          </Button>
        </div>
      </div>
    </Modal>
  );
}
