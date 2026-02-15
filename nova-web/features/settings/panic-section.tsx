"use client";

import { useSettingsStore } from "@shared/stores/settings-store";
import { Icon } from "@shared/ui/icon";
import { SectionHeading } from "@shared/ui/section-heading";
import { ToggleRow } from "@shared/ui/toggle-switch";
import { ShieldAlert, Keyboard } from "lucide-react";

export function PanicSection() {
  const { panic, setPanic } = useSettingsStore();

  return (
    <div>
      <SectionHeading title="Тревожная кнопка" icon={ShieldAlert} />

      <div className="surface p-4">
        <div className="flex items-center gap-3 mb-4">
          <Icon icon={ShieldAlert} size={16} className="text-nova-red shrink-0" />
          <div className="flex-1">
            <span className="text-xs font-medium text-text-primary block">
              Экстренное уничтожение данных
            </span>
            <span className="text-xs text-text-disabled">
              Мгновенно удаляет все локальные данные
            </span>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Icon icon={Keyboard} size={12} className="text-text-disabled" />
              <span className="text-xs text-text-secondary">Горячая клавиша</span>
            </div>
            <span className="text-xs font-mono text-[var(--accent-color)] bg-[var(--bg-tertiary)] px-2 py-1 rounded">
              {panic.hotkey}
            </span>
          </div>

          <ToggleRow
            label="Уничтожить сообщения"
            checked={panic.cleanMessages}
            onChange={(v) => setPanic({ cleanMessages: v })}
          />
          <ToggleRow
            label="Уничтожить ключи шифрования"
            checked={panic.cleanKeys}
            onChange={(v) => setPanic({ cleanKeys: v })}
          />
          <ToggleRow
            label="Уничтожить медиа-кэш"
            checked={panic.cleanMedia}
            onChange={(v) => setPanic({ cleanMedia: v })}
          />
        </div>
      </div>
    </div>
  );
}
