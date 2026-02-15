"use client";

import { useState, useCallback } from "react";
import { useSettingsStore } from "@shared/stores/settings-store";
import { api, ApiError } from "@shared/lib/api";
import { useAuthStore } from "@shared/stores/auth-store";
import { Icon } from "@shared/ui/icon";
import { SectionHeading } from "@shared/ui/section-heading";
import { Flame, Loader2, Check, AlertTriangle } from "lucide-react";

const PERIODS = [
  { days: 0, label: "Выключено" },
  { days: 30, label: "1 месяц" },
  { days: 180, label: "6 месяцев" },
  { days: 365, label: "1 год" },
] as const;

export function AutoDestructSection() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const { autoDestructDays, setAutoDestructDays } = useSettingsStore();
  const [saving, setSaving] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSelect = useCallback(async (days: number) => {
    if (days === autoDestructDays || saving) return;
    setSaving(true);
    setConfirmed(false);
    setError(null);
    try {
      await api.auth.setAutoDestruct(days);
      setAutoDestructDays(days);
      setConfirmed(true);
      setTimeout(() => setConfirmed(false), 2000);
    } catch (err) {
      if (err instanceof ApiError && err.isNetwork) {
        setError("Нет связи с сервером");
      } else {
        setError("Не удалось сохранить");
      }
      setTimeout(() => setError(null), 3000);
    } finally {
      setSaving(false);
    }
  }, [autoDestructDays, setAutoDestructDays, saving]);

  return (
    <div>
      <SectionHeading title="Автоуничтожение аккаунта" icon={Flame} />

      <div className="surface p-4 mt-2">
        <span className="text-xs text-text-disabled block mb-3">
          Аккаунт и все данные будут удалены при неактивности дольше указанного периода.
        </span>

        <div className="grid grid-cols-2 gap-2">
          {PERIODS.map((p) => {
            const active = autoDestructDays === p.days;
            return (
              <button
                key={p.days}
                onClick={() => handleSelect(p.days)}
                disabled={saving || !isAuthenticated}
                className={`p-3 rounded text-xs text-left transition-colors ${
                  active
                    ? p.days === 0
                      ? "bg-nova-mint/10 ring-1 ring-nova-mint/30 text-nova-mint"
                      : "bg-nova-red/10 ring-1 ring-nova-red/30 text-nova-red"
                    : "surface-elevated text-text-secondary hover:bg-[var(--bg-tertiary)]/40 disabled:opacity-40 disabled:cursor-not-allowed"
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 mt-3 h-5">
          {saving && (
            <>
              <Icon icon={Loader2} size={12} className="text-text-disabled animate-spin" />
              <span className="text-xs text-text-disabled">Сохранение...</span>
            </>
          )}
          {confirmed && (
            <>
              <Icon icon={Check} size={12} className="text-nova-mint" />
              <span className="text-xs text-nova-mint">Сохранено</span>
            </>
          )}
          {error && (
            <>
              <Icon icon={AlertTriangle} size={12} className="text-nova-red" />
              <span className="text-xs text-nova-red">{error}</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
