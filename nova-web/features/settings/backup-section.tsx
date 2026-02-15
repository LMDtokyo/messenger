"use client";

import { useState, useCallback } from "react";
import { useBackupStore } from "@shared/stores/backup-store";
import { deriveBackupKey } from "@shared/lib/backup-crypto";
import { SectionHeading } from "@shared/ui/section-heading";
import { Button } from "@shared/ui/button";
import { Icon } from "@shared/ui/icon";
import { Cloud, Trash2, KeyRound, Loader2, Check, AlertTriangle } from "lucide-react";

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString("ru-RU", {
    day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

const PHASE_LABELS: Record<string, string> = {
  collecting: "Сбор данных...",
  encrypting: "Шифрование...",
  uploading: "Загрузка...",
  downloading: "Скачивание...",
  decrypting: "Расшифровка...",
  importing: "Импорт...",
  done: "Готово",
};

export function BackupSection() {
  const {
    backupKey, lastBackupAt, lastBackupSize,
    isBackingUp, progressPhase, progressPercent,
    error, createBackup, deleteBackup, clearError,
  } = useBackupStore();

  const [seedInput, setSeedInput] = useState("");
  const [deriving, setDeriving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleDeriveSeed = useCallback(async () => {
    if (!seedInput.trim()) return;
    setDeriving(true);
    try {
      const seedBytes = new TextEncoder().encode(seedInput.trim());
      const key = await deriveBackupKey(seedBytes);
      seedBytes.fill(0);
      useBackupStore.getState().setBackupKey(key);
      setSeedInput("");
    } catch {
      useBackupStore.getState().clearError();
    } finally {
      setDeriving(false);
    }
  }, [seedInput]);

  const handleDelete = useCallback(async () => {
    await deleteBackup();
    setConfirmDelete(false);
  }, [deleteBackup]);

  return (
    <div>
      <SectionHeading title="Облачный бэкап" icon={Cloud} />

      <div className="surface p-4 space-y-4">
        {lastBackupAt && (
          <div className="flex items-center justify-between text-xs">
            <span className="text-text-secondary">
              Последний бэкап: {formatDate(lastBackupAt)}
            </span>
            {lastBackupSize && (
              <span className="text-text-disabled font-mono">{formatSize(lastBackupSize)}</span>
            )}
          </div>
        )}

        {!backupKey ? (
          <div className="space-y-3">
            <p className="text-xs text-text-disabled">
              Для шифрования бэкапа введите seed-фразу
            </p>
            <div className="flex gap-2">
              <input
                type="password"
                value={seedInput}
                onChange={(e) => setSeedInput(e.target.value)}
                placeholder="24 слова через пробел"
                className="flex-1 px-3 py-2 rounded text-xs bg-[var(--bg-secondary)] border border-nova-smoke/30 text-text-primary placeholder:text-text-disabled focus:outline-none focus:border-nova-cyan/50"
                onKeyDown={(e) => e.key === "Enter" && handleDeriveSeed()}
              />
              <Button
                onClick={handleDeriveSeed}
                variant="secondary"
                disabled={deriving || !seedInput.trim()}
                className="text-xs shrink-0 flex items-center gap-1.5"
              >
                <Icon icon={deriving ? Loader2 : KeyRound} size={14} className={deriving ? "animate-spin" : ""} />
                Ключ
              </Button>
            </div>
          </div>
        ) : (
          <>
            {isBackingUp && progressPhase && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-text-secondary">{PHASE_LABELS[progressPhase] ?? progressPhase}</span>
                  <span className="text-text-disabled font-mono">{progressPercent}%</span>
                </div>
                <div className="h-1 bg-[var(--bg-secondary)] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[var(--accent-color)] transition-all duration-300"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
            )}

            <Button
              onClick={createBackup}
              variant="secondary"
              disabled={isBackingUp}
              className="w-full text-xs flex items-center justify-center gap-2"
            >
              <Icon icon={isBackingUp ? Loader2 : progressPhase === "done" ? Check : Cloud} size={14} className={isBackingUp ? "animate-spin" : ""} />
              {isBackingUp ? "Создание бэкапа..." : progressPhase === "done" ? "Бэкап создан" : "Создать бэкап"}
            </Button>

            {lastBackupAt && (
              <>
                {!confirmDelete ? (
                  <button
                    onClick={() => setConfirmDelete(true)}
                    className="w-full text-xs text-text-disabled hover:text-nova-red transition-colors py-1.5 flex items-center justify-center gap-1.5"
                  >
                    <Icon icon={Trash2} size={12} />
                    Удалить бэкап с сервера
                  </button>
                ) : (
                  <div className="flex gap-2">
                    <Button onClick={handleDelete} variant="secondary" className="flex-1 text-xs text-nova-red">
                      Да, удалить
                    </Button>
                    <Button onClick={() => setConfirmDelete(false)} variant="secondary" className="flex-1 text-xs">
                      Отмена
                    </Button>
                  </div>
                )}
              </>
            )}
          </>
        )}

        {error && (
          <div className="flex items-start gap-2 text-xs text-nova-amber bg-nova-amber/10 rounded px-3 py-2">
            <Icon icon={AlertTriangle} size={14} className="shrink-0 mt-0.5" />
            <span>{error}</span>
            <button onClick={clearError} className="ml-auto text-text-disabled hover:text-text-primary shrink-0">&times;</button>
          </div>
        )}
      </div>
    </div>
  );
}
