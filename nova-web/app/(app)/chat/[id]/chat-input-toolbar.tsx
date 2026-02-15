"use client";

import { useState, useRef, useCallback } from "react";
import { Icon } from "@shared/ui/icon";
import { Paperclip, Timer, EyeOff } from "lucide-react";
import { clsx } from "clsx";

const TIMER_OPTIONS = [
  { label: "Выкл", value: 0 },
  { label: "30с", value: 30 },
  { label: "5м", value: 300 },
  { label: "1ч", value: 3600 },
  { label: "24ч", value: 86400 },
] as const;

interface ToolbarProps {
  files: File[];
  spoilerCount: number;
  disappearTimer: number;
  onAddFiles: (files: FileList | null) => void;
  onSpoilerToggle: () => void;
  onTimerChange: (value: number) => void;
}

export function ChatInputToolbar({
  files, spoilerCount, disappearTimer,
  onAddFiles, onSpoilerToggle, onTimerChange,
}: ToolbarProps) {
  const [timerOpen, setTimerOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleTimerSelect = useCallback((value: number) => {
    onTimerChange(value);
    setTimerOpen(false);
  }, [onTimerChange]);

  return (
    <>
      <input
        ref={fileInputRef}
        type="file"
        multiple
        className="hidden"
        onChange={(e) => {
          onAddFiles(e.target.files);
          e.target.value = "";
        }}
      />

      <button
        onClick={() => fileInputRef.current?.click()}
        className="p-2 rounded hover:bg-[var(--bg-tertiary)] transition-colors shrink-0 self-center group relative"
      >
        <Icon icon={Paperclip} size={18} className={files.length > 0 ? "text-[var(--accent-color)]" : "text-text-secondary"} />
        <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-1 text-xs text-text-disabled
                         opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap pointer-events-none">
          E2E Encrypted
        </span>
      </button>

      <button
        onClick={onSpoilerToggle}
        className={clsx(
          "p-2 rounded transition-colors shrink-0 self-center",
          spoilerCount > 0
            ? "text-nova-violet hover:bg-nova-violet/10"
            : "text-text-secondary hover:bg-[var(--bg-tertiary)]"
        )}
        title="Спойлер (выделите текст)"
      >
        <Icon icon={EyeOff} size={18} />
      </button>

      <div className="relative shrink-0 self-center">
        <button
          onClick={() => setTimerOpen(!timerOpen)}
          className={clsx(
            "p-2 rounded transition-colors",
            disappearTimer > 0
              ? "text-nova-amber hover:bg-nova-amber/10"
              : "text-text-secondary hover:bg-[var(--bg-tertiary)]"
          )}
        >
          <Icon icon={Timer} size={18} />
        </button>

        {timerOpen && (
          <div className="absolute bottom-full left-0 mb-2 surface-elevated rounded-lg p-1 min-w-[100px] z-10">
            {TIMER_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => handleTimerSelect(opt.value)}
                className={clsx(
                  "block w-full text-left px-3 py-1.5 rounded text-xs transition-colors",
                  disappearTimer === opt.value
                    ? "text-[var(--accent-color)] bg-[var(--accent-color)]/10"
                    : "text-text-secondary hover:bg-[var(--bg-tertiary)]"
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
