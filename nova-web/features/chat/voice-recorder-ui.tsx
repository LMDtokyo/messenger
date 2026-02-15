"use client";

import { useCallback } from "react";
import { Icon } from "@shared/ui/icon";
import { X, Send } from "lucide-react";

interface VoiceRecorderUIProps {
  durationMs: number;
  waveform: number[];
  onStop: () => void;
  onCancel: () => void;
}

function formatDuration(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${sec.toString().padStart(2, "0")}`;
}

const VISIBLE_BARS = 24;

export function VoiceRecorderUI({ durationMs, waveform, onStop, onCancel }: VoiceRecorderUIProps) {
  const bars = waveform.slice(-VISIBLE_BARS);
  const localMax = Math.max(...bars, 0.01);

  const handleCancel = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    onCancel();
  }, [onCancel]);

  const handleStop = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    onStop();
  }, [onStop]);

  return (
    <div className="flex items-center gap-3 flex-1 px-1">
      <button
        onClick={handleCancel}
        className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-colors hover:brightness-110"
        style={{ background: "#EF4444" }}
      >
        <Icon icon={X} size={18} className="text-white" />
      </button>

      <div className="flex-1 flex items-center gap-0.5 h-6 overflow-hidden">
        {bars.map((amp, i) => {
          const normalized = amp / localMax;
          const height = Math.max(8, normalized * 100);
          const opacity = 0.6 + normalized * 0.4;
          return (
            <div
              key={i}
              className="w-1 rounded-full shrink-0 transition-all duration-75"
              style={{
                height: `${height}%`,
                background: "var(--accent-color)",
                opacity,
              }}
            />
          );
        })}
        {bars.length < VISIBLE_BARS &&
          Array.from({ length: VISIBLE_BARS - bars.length }).map((_, i) => (
            <div
              key={`empty-${i}`}
              className="w-1 rounded-full shrink-0"
              style={{ height: "8%", background: "var(--accent-color)", opacity: 0.15 }}
            />
          ))
        }
      </div>

      <div className="flex items-center gap-1.5 shrink-0">
        <div
          className="w-2 h-2 rounded-full animate-pulse"
          style={{ background: "#EF4444" }}
        />
        <span className="text-xs text-text-primary font-mono min-w-[36px]">
          {formatDuration(durationMs)}
        </span>
      </div>

      <button
        onClick={handleStop}
        className="p-2 rounded-lg shrink-0 transition-colors hover:brightness-110"
        style={{ background: "var(--bg-tertiary)" }}
      >
        <Icon icon={Send} size={14} className="text-[var(--accent-color)]" />
      </button>
    </div>
  );
}
