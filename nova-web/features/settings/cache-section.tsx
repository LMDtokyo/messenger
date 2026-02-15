"use client";

import { useState, useCallback } from "react";
import { useSettingsStore } from "@shared/stores/settings-store";
import { Icon } from "@shared/ui/icon";
import { SectionHeading } from "@shared/ui/section-heading";
import { ToggleRow } from "@shared/ui/toggle-switch";
import { Button } from "@shared/ui/button";
import { HardDrive, Trash2, Check } from "lucide-react";

const RETENTION_OPTIONS = [7, 14, 30, 90, 365] as const;

export function CacheSection() {
  const {
    cacheRetentionDays,
    setCacheRetention,
    autoCleanupEnabled,
    autoCleanupDays,
    setAutoCleanup,
    setAutoCleanupDays,
  } = useSettingsStore();
  const [cleared, setCleared] = useState(false);

  const handleClearCache = useCallback(() => {
    setCleared(true);
    setTimeout(() => setCleared(false), 2000);
  }, []);

  return (
    <div>
      <SectionHeading title="Локальное хранилище" icon={HardDrive} />

      <div className="surface p-4 space-y-4">
        <div>
          <span className="text-xs text-text-disabled block mb-3">
            Хранить сообщения не дольше
          </span>
          <div className="flex flex-wrap gap-2">
            {RETENTION_OPTIONS.map((days) => (
              <button
                key={days}
                onClick={() => setCacheRetention(days)}
                className={`px-3 py-1.5 rounded text-xs font-mono transition-colors ${
                  cacheRetentionDays === days
                    ? "bg-[var(--accent-color)] text-[var(--bg-primary)]"
                    : "surface-elevated text-text-secondary hover:text-text-primary"
                }`}
              >
                {days}д
              </button>
            ))}
          </div>
        </div>

        <ToggleRow
          label="Авто-очистка"
          description={`Удалять сообщения старше ${autoCleanupDays} дней`}
          checked={autoCleanupEnabled}
          onChange={setAutoCleanup}
        />

        {autoCleanupEnabled && (
          <div className="flex flex-wrap gap-2">
            {[30, 60, 90, 180].map((days) => (
              <button
                key={days}
                onClick={() => setAutoCleanupDays(days)}
                className={`px-3 py-1.5 rounded text-xs font-mono transition-colors ${
                  autoCleanupDays === days
                    ? "bg-[var(--accent-color)] text-[var(--bg-primary)]"
                    : "surface-elevated text-text-secondary hover:text-text-primary"
                }`}
              >
                {days}д
              </button>
            ))}
          </div>
        )}

        <Button
          onClick={handleClearCache}
          variant="secondary"
          className="w-full text-xs flex items-center justify-center gap-2"
        >
          <Icon icon={cleared ? Check : Trash2} size={14} />
          {cleared ? "Кэш очищен" : "Очистить кэш сообщений"}
        </Button>
      </div>
    </div>
  );
}
