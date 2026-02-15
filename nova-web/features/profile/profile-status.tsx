"use client";

import { useSettingsStore } from "@shared/stores/settings-store";
import { Icon } from "@shared/ui/icon";
import { SafeText } from "@shared/ui/safe-text";
import { SectionHeading } from "@shared/ui/section-heading";
import { SmilePlus, X } from "lucide-react";

const EMOJI_PRESETS = ["🟢", "🔴", "🌙", "💻", "🔒", "🚀", "✈️", "🎧", "📵", "⚡"];

export function ProfileStatus() {
  const {
    statusEmoji,
    statusText,
    setStatusEmoji,
    setStatusText,
  } = useSettingsStore();

  const hasStatus = statusEmoji || statusText;

  return (
    <div>
      <SectionHeading title="Статус" icon={SmilePlus} />

      {hasStatus && (
        <div className="surface p-3 mb-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            {statusEmoji && <span className="text-lg">{statusEmoji}</span>}
            <SafeText sanitized className="text-sm text-text-primary">{statusText}</SafeText>
          </div>
          <button
            onClick={() => {
              setStatusEmoji("");
              setStatusText("");
            }}
            className="p-2.5 rounded hover:bg-[var(--bg-tertiary)] transition-colors"
          >
            <Icon icon={X} size={14} className="text-text-disabled" />
          </button>
        </div>
      )}

      <div className="surface p-4 space-y-3">
        <div>
          <span className="text-xs text-text-disabled block mb-2">Эмодзи</span>
          <div className="flex flex-wrap gap-1.5">
            {EMOJI_PRESETS.map((emoji) => (
              <button
                key={emoji}
                onClick={() => setStatusEmoji(statusEmoji === emoji ? "" : emoji)}
                className={`w-11 h-11 flex items-center justify-center rounded text-lg transition-colors ${
                  statusEmoji === emoji
                    ? "bg-[var(--accent-color)]/10 ring-1 ring-[var(--accent-color)]/30"
                    : "hover:bg-[var(--bg-tertiary)]"
                }`}
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>

        <div>
          <span className="text-xs text-text-disabled block mb-2">Текст статуса</span>
          <input
            type="text"
            value={statusText}
            onChange={(e) => setStatusText(e.target.value)}
            maxLength={80}
            placeholder="Чем вы заняты..."
            autoComplete="off"
            spellCheck={false}
            data-lpignore="true"
            data-form-type="other"
            className="w-full bg-[var(--bg-tertiary)] rounded px-3 py-2 text-sm text-text-primary
                       placeholder:text-text-disabled
                       focus:outline-none focus:ring-1 focus:ring-[var(--accent-color)]/30
                       transition-colors"
          />
          <span className="text-xs text-text-disabled mt-1 block text-right">
            {statusText.length}/80
          </span>
        </div>

        <span className="text-xs text-text-disabled block">
          Статус виден только контактам через E2E-синхронизацию
        </span>
      </div>
    </div>
  );
}
