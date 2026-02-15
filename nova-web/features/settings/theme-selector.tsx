"use client";

import { useThemeStore } from "@shared/stores/theme-store";
import { THEME_PRESETS } from "@shared/config/themes";
import { Icon } from "@shared/ui/icon";
import { Check } from "lucide-react";

export function ThemeSelector() {
  const { themeId, setTheme } = useThemeStore();

  return (
    <div className="grid grid-cols-3 gap-2">
      {THEME_PRESETS.map((preset) => {
        const active = themeId === preset.id;
        return (
          <button
            key={preset.id}
            onClick={() => setTheme(preset.id)}
            className={`relative p-3 rounded transition-all ${
              active
                ? "ring-2 ring-[var(--accent-color)]"
                : "hover:ring-1 hover:ring-[var(--border-primary)]"
            }`}
            style={{ background: preset.vars["--bg-secondary"] }}
          >
            <div className="space-y-1.5 mb-2">
              <div
                className="h-1.5 w-full rounded-full"
                style={{ background: preset.vars["--bg-elevated"] }}
              />
              <div
                className="h-1.5 w-3/4 rounded-full"
                style={{ background: preset.vars["--bg-elevated"] }}
              />
              <div
                className="h-1.5 w-1/2 rounded-full"
                style={{ background: preset.vars["--bg-elevated"] }}
              />
            </div>
            <span
              className="text-xs font-medium"
              style={{ color: preset.vars["--text-primary"] }}
            >
              {preset.label}
            </span>
            {active && (
              <div className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-[var(--accent-color)] flex items-center justify-center">
                <Icon icon={Check} size={12} className="text-[var(--bg-primary)]" />
              </div>
            )}
          </button>
        );
      })}
    </div>
  );
}
