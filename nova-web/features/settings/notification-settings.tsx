"use client";

import { useCallback } from "react";
import { useSettingsStore } from "@shared/stores/settings-store";
import { Icon } from "@shared/ui/icon";
import { ToggleRow } from "@shared/ui/toggle-switch";
import { Bell, MessageSquare, EyeOff, Volume2, Construction } from "lucide-react";
import { notificationSound } from "@shared/lib/notification-sound";

export function NotificationSettings() {
  const {
    notificationsEnabled,
    setNotificationsEnabled,
    notifyDMs,
    setNotifyDMs,
    notifyGroups,
    setNotifyGroups,
    hidePreview,
    setHidePreview,
  } = useSettingsStore();

  const handleToggle = useCallback((enabled: boolean) => {
    setNotificationsEnabled(enabled);
    if (enabled) notificationSound.play();
  }, [setNotificationsEnabled]);

  return (
    <div className="space-y-4">
      <div className="surface p-4">
        <div className="flex items-center gap-3 mb-4">
          <Icon icon={Bell} size={16} className="text-text-secondary shrink-0" />
          <div>
            <span className="text-xs font-medium text-text-primary block">
              Звуковые уведомления
            </span>
            <span className="text-xs text-text-disabled">
              Звуковой сигнал при новых сообщениях
            </span>
          </div>
        </div>

        <ToggleRow
          label="Включить уведомления"
          checked={notificationsEnabled}
          onChange={handleToggle}
        />
      </div>

      {notificationsEnabled && (
        <div className="surface p-4 space-y-3">
          <div className="flex items-center gap-2 mb-2">
            <Icon icon={MessageSquare} size={12} className="text-text-disabled" />
            <span className="text-xs text-text-disabled">Каналы</span>
          </div>

          <ToggleRow
            label="Личные сообщения"
            checked={notifyDMs}
            onChange={setNotifyDMs}
          />
          <ToggleRow
            label="Группы"
            checked={notifyGroups}
            onChange={setNotifyGroups}
          />

          <div
            className="my-2"
            style={{ height: 1, background: "var(--border-primary)" }}
          />

          <div className="flex items-center gap-3 mb-2">
            <Icon icon={EyeOff} size={12} className="text-text-disabled" />
            <span className="text-xs text-text-disabled">Приватность</span>
          </div>

          <ToggleRow
            label="Скрывать превью"
            description="Уведомления без текста сообщения"
            checked={hidePreview}
            onChange={setHidePreview}
          />
        </div>
      )}

      <div className="surface p-4">
        <div className="flex items-center gap-3">
          <Icon icon={Construction} size={16} className="text-text-disabled shrink-0" />
          <div>
            <span className="text-xs font-medium text-text-disabled block">
              Push-уведомления
            </span>
            <span className="text-[10px] text-text-disabled">
              В разработке
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
