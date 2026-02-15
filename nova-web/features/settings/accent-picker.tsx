"use client";

import { useState, useCallback } from "react";
import { useThemeStore } from "@shared/stores/theme-store";
import { ACCENT_PRESETS } from "@shared/config/themes";
import { Icon } from "@shared/ui/icon";
import { Check } from "lucide-react";

export function AccentPicker() {
  const { accentColor, setAccent } = useThemeStore();
  const [customOpen, setCustomOpen] = useState(false);
  const [customValue, setCustomValue] = useState(accentColor);

  const isCustom = !ACCENT_PRESETS.some((p) => p.color === accentColor);

  const handleCustomApply = useCallback(() => {
    if (/^#[0-9a-f]{6}$/i.test(customValue)) {
      setAccent(customValue);
    }
  }, [customValue, setAccent]);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {ACCENT_PRESETS.map((preset) => {
          const active = accentColor === preset.color;
          return (
            <button
              key={preset.id}
              onClick={() => setAccent(preset.color)}
              className="group flex flex-col items-center gap-1.5"
            >
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center transition-all ${
                  active ? "ring-2 ring-offset-2 ring-offset-[var(--bg-primary)]" : "hover:scale-110"
                }`}
                style={{
                  background: preset.color,
                  ...(active && { "--tw-ring-color": preset.color } as React.CSSProperties),
                }}
              >
                {active && (
                  <Icon icon={Check} size={16} className="text-[var(--bg-primary)]" />
                )}
              </div>
              <span className="text-xs text-text-disabled group-hover:text-text-secondary transition-colors">
                {preset.name}
              </span>
            </button>
          );
        })}

        <button
          onClick={() => setCustomOpen((v) => !v)}
          className="flex flex-col items-center gap-1.5"
        >
          <div
            className={`w-10 h-10 rounded-full flex items-center justify-center transition-all
              border-2 border-dashed ${
                isCustom
                  ? "ring-2 ring-offset-2 ring-offset-[var(--bg-primary)]"
                  : "border-[var(--border-primary)] hover:scale-110"
              }`}
            style={{
              background: isCustom ? accentColor : "transparent",
              borderColor: isCustom ? accentColor : undefined,
              ...(isCustom && { "--tw-ring-color": accentColor } as React.CSSProperties),
            }}
          >
            {isCustom ? (
              <Icon icon={Check} size={16} className="text-[var(--bg-primary)]" />
            ) : (
              <span className="text-xs text-text-disabled">+</span>
            )}
          </div>
          <span className="text-xs text-text-disabled">Custom</span>
        </button>
      </div>

      {customOpen && (
        <div className="flex items-center gap-2 p-3 surface rounded">
          <input
            type="color"
            value={customValue}
            onChange={(e) => setCustomValue(e.target.value)}
            className="w-8 h-8 rounded cursor-pointer bg-transparent border-none"
          />
          <input
            type="text"
            value={customValue}
            onChange={(e) => setCustomValue(e.target.value)}
            placeholder="#00F0FF"
            maxLength={7}
            autoComplete="off"
            spellCheck={false}
            data-lpignore="true"
            data-form-type="other"
            className="flex-1 bg-[var(--bg-tertiary)] rounded px-3 py-1.5 text-xs text-[var(--text-primary)]
                       font-mono border border-[var(--border-primary)] focus:border-[var(--accent-color)] focus:outline-none"
          />
          <button
            onClick={handleCustomApply}
            disabled={!/^#[0-9a-f]{6}$/i.test(customValue)}
            className="btn-primary text-xs !px-3 !py-1.5"
          >
            Применить
          </button>
        </div>
      )}
    </div>
  );
}
