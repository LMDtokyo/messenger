"use client";

import { useCallback, useRef } from "react";
import { Icon } from "@shared/ui/icon";
import { Play, Pause, X, Mic, Music } from "lucide-react";
import { useAudioPlayerStore } from "@shared/stores/audio-player-store";

function formatTime(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${sec.toString().padStart(2, "0")}`;
}

const SPEED_OPTIONS = [1, 1.5, 2] as const;

export function AudioPlayerBar() {
  const track = useAudioPlayerStore((s) => s.track);
  const playing = useAudioPlayerStore((s) => s.playing);
  const currentMs = useAudioPlayerStore((s) => s.currentMs);
  const speed = useAudioPlayerStore((s) => s.speed);
  const pause = useAudioPlayerStore((s) => s.pause);
  const resume = useAudioPlayerStore((s) => s.resume);
  const stop = useAudioPlayerStore((s) => s.stop);
  const seek = useAudioPlayerStore((s) => s.seek);
  const setSpeed = useAudioPlayerStore((s) => s.setSpeed);

  const progressRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);

  const handleToggle = useCallback(() => {
    if (playing) pause();
    else resume();
  }, [playing, pause, resume]);

  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const d = useAudioPlayerStore.getState().track?.durationMs ?? 0;
    const container = progressRef.current;
    if (!container || d === 0) return;
    draggingRef.current = true;
    container.setPointerCapture(e.pointerId);

    const doSeek = (ev: React.PointerEvent<HTMLDivElement> | PointerEvent) => {
      const dur = useAudioPlayerStore.getState().track?.durationMs ?? 0;
      if (dur === 0) return;
      const rect = container.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (ev.clientX - rect.left) / rect.width));
      seek(dur * ratio);
    };
    doSeek(e);

    const onMove = (ev: PointerEvent) => doSeek(ev);
    const onUp = () => {
      draggingRef.current = false;
      container.removeEventListener("pointermove", onMove);
      container.removeEventListener("pointerup", onUp);
    };
    container.addEventListener("pointermove", onMove);
    container.addEventListener("pointerup", onUp);
  }, [seek]);

  const handleSpeed = useCallback(() => {
    const idx = SPEED_OPTIONS.indexOf(speed as 1 | 1.5 | 2);
    const next = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    setSpeed(next);
  }, [speed, setSpeed]);

  if (!track) return null;

  const progress = track.durationMs > 0 ? Math.min(1, currentMs / track.durationMs) : 0;
  const TrackIcon = track.isVoice ? Mic : Music;

  return (
    <div
      className="shrink-0 flex flex-col"
      style={{ background: "var(--bg-secondary)", borderTop: "1px solid var(--border-primary)" }}
    >
      <div
        ref={progressRef}
        className="w-full h-1 cursor-pointer select-none touch-none relative group"
        style={{ background: "var(--bg-tertiary)" }}
        onPointerDown={handlePointerDown}
      >
        <div
          className="h-full absolute left-0 top-0"
          style={{
            width: `${progress * 100}%`,
            background: "var(--accent-color)",
            transition: draggingRef.current ? "none" : "width 200ms linear",
          }}
        />
        <div
          className="absolute top-1/2 -translate-y-1/2 w-3 h-3 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
          style={{
            left: `calc(${progress * 100}% - 6px)`,
            background: "var(--accent-color)",
            boxShadow: "0 0 8px rgba(0,240,255,0.5)",
            transition: draggingRef.current
              ? "opacity 150ms"
              : "left 200ms linear, opacity 150ms",
          }}
        />
      </div>

      <div className="px-3 py-1.5 flex items-center gap-2.5">
        <button
          onClick={handleToggle}
          className="w-8 h-8 rounded-full flex items-center justify-center shrink-0 transition-all"
          style={{
            background: "var(--accent-color-10, rgba(0,240,255,0.1))",
            boxShadow: playing ? "0 0 10px rgba(0,240,255,0.15)" : "none",
          }}
        >
          <Icon icon={playing ? Pause : Play} size={13} className="text-[var(--accent-color)]" />
        </button>

        <Icon icon={TrackIcon} size={13} className="text-text-disabled shrink-0" />

        <div className="flex-1 min-w-0">
          <div className="text-[11px] text-text-primary truncate leading-tight">{track.name}</div>
          <div className="text-[10px] text-text-disabled font-mono leading-tight mt-0.5">
            {formatTime(currentMs)} / {formatTime(track.durationMs)}
          </div>
        </div>

        <button
          onClick={handleSpeed}
          className="text-[10px] font-semibold px-1.5 py-0.5 rounded shrink-0 transition-colors"
          style={{ background: "var(--bg-tertiary)", color: "var(--text-secondary, #94A3B8)" }}
        >
          {speed}x
        </button>

        <button
          onClick={stop}
          className="p-1.5 rounded-full hover:bg-[var(--bg-tertiary)] transition-colors shrink-0"
        >
          <Icon icon={X} size={13} className="text-text-secondary" />
        </button>
      </div>
    </div>
  );
}
