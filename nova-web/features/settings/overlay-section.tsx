"use client";

import { useSettingsStore } from "@shared/stores/settings-store";
import { Icon } from "@shared/ui/icon";
import { ToggleSwitch } from "@shared/ui/toggle-switch";
import { EyeOff } from "lucide-react";

export function OverlaySection() {
  const { privacyOverlayEnabled, setPrivacyOverlay } = useSettingsStore();

  return (
    <div className="surface p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Icon icon={EyeOff} size={16} className="text-text-secondary shrink-0" />
          <div>
            <span className="text-xs font-medium text-text-primary block">
              Оверлей приватности
            </span>
            <span className="text-xs text-text-disabled">
              Размытие экрана при потере фокуса
            </span>
          </div>
        </div>
        <ToggleSwitch
          checked={privacyOverlayEnabled}
          onChange={setPrivacyOverlay}
        />
      </div>
    </div>
  );
}
