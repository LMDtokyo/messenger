"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { Icon } from "@shared/ui/icon";
import { Play, Pause, Download } from "lucide-react";
import { WaveformView } from "@shared/ui/waveform-view";
import { useAudioPlayerStore, registerGlobalAudio } from "@shared/stores/audio-player-store";
import { extractWaveform } from "@shared/lib/waveform-extract";
import { resolveAudioUrl } from "./voice-player";
import type { Attachment } from "@entities/message/types";

function formatTime(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${sec.toString().padStart(2, "0")}`;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const SPEED_OPTIONS = [1, 1.5, 2] as const;
const WAVEFORM_BARS = 48;

function makePlaceholder(n: number): number[] {
  const wf: number[] = [];
  for (let i = 0; i < n; i++) {
    const t = i / n;
    wf.push(0.2 + 0.12 * Math.sin(t * Math.PI * 7) + 0.08 * Math.sin(t * Math.PI * 17));
  }
  return wf;
}

const PLACEHOLDER = makePlaceholder(WAVEFORM_BARS);

interface MusicPlayerProps {
  attachment: Attachment;
  chatId?: string;
}

export function MusicPlayer({ attachment, chatId }: MusicPlayerProps) {
  const globalTrackId = useAudioPlayerStore((s) => s.track?.id);
  const globalPlaying = useAudioPlayerStore((s) => s.playing);
  const globalCurrentMs = useAudioPlayerStore((s) => s.currentMs);
  const globalDurationMs = useAudioPlayerStore((s) => s.track?.durationMs);
  const storePlay = useAudioPlayerStore((s) => s.play);
  const storeSetCurrentMs = useAudioPlayerStore((s) => s.setCurrentMs);
  const storeSetPlaying = useAudioPlayerStore((s) => s.setPlaying);
  const storeCacheWaveform = useAudioPlayerStore((s) => s.cacheWaveform);
  const storeUpdateWaveform = useAudioPlayerStore((s) => s.updateTrackWaveform);
  const storeUpdateDuration = useAudioPlayerStore((s) => s.updateTrackDuration);
  const cachedWaveform = useAudioPlayerStore((s) => s.waveformCache.get(attachment.id));

  const isActive = globalTrackId === attachment.id;
  const playing = isActive && globalPlaying;
  const currentMs = isActive ? globalCurrentMs : 0;

  const [loading, setLoading] = useState(false);
  const [speedIdx, setSpeedIdx] = useState(0);
  const [waveform, setWaveform] = useState<number[] | null>(cachedWaveform ?? null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urlRef = useRef<string | null>(null);

  const durationMs = (isActive ? globalDurationMs : undefined) || attachment.durationMs || 0;
  const speed = SPEED_OPTIONS[speedIdx];
  const progress = durationMs > 0 ? Math.min(1, currentMs / durationMs) : 0;
  const bars = waveform ?? cachedWaveform ?? PLACEHOLDER;

  useEffect(() => {
    return () => {
      const audio = audioRef.current;
      if (audio) {
        audio.onended = null;
        audio.ontimeupdate = null;
        audio.onloadedmetadata = null;
      }
      audioRef.current = null;
      if (urlRef.current && globalTrackId !== attachment.id) {
        URL.revokeObjectURL(urlRef.current);
        urlRef.current = null;
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const togglePlay = useCallback(async () => {
    if (playing) {
      audioRef.current?.pause();
      storeSetPlaying(false);
      return;
    }

    let audio = audioRef.current;
    if (!audio) {
      setLoading(true);
      const url = await resolveAudioUrl(attachment);
      if (!url) { setLoading(false); return; }
      urlRef.current = url;
      audio = new Audio(url);
      audio.playbackRate = speed;
      audioRef.current = audio;

      audio.onended = () => {
        storeSetPlaying(false);
        storeSetCurrentMs(0);
      };
      audio.ontimeupdate = () => {
        storeSetCurrentMs(audio!.currentTime * 1000);
      };
      audio.onloadedmetadata = () => {
        if (audio!.duration && isFinite(audio!.duration)) {
          storeUpdateDuration(audio!.duration * 1000);
        }
      };

      if (!cachedWaveform) {
        extractWaveform(url, WAVEFORM_BARS).then((wf) => {
          setWaveform(wf);
          storeCacheWaveform(attachment.id, wf);
          storeUpdateWaveform(wf);
        }).catch(() => {});
      }

      setLoading(false);
    }

    registerGlobalAudio(audio, () => {
      audio!.pause();
      storeSetPlaying(false);
      storeSetCurrentMs(0);
    });
    audio.playbackRate = speed;

    const realDuration = audio.duration && isFinite(audio.duration) ? audio.duration * 1000 : 0;
    const track = {
      id: attachment.id,
      name: attachment.name,
      durationMs: realDuration || durationMs,
      isVoice: false,
      waveform: cachedWaveform ?? waveform ?? undefined,
      chatId,
      sizeBytes: attachment.sizeBytes,
    };

    try {
      await audio.play();
      storePlay(track, audio);
    } catch {
      storeSetPlaying(false);
    }
  }, [playing, attachment, speed, durationMs, chatId, cachedWaveform, waveform,
      storePlay, storeSetPlaying, storeSetCurrentMs, storeCacheWaveform, storeUpdateWaveform, storeUpdateDuration]);

  const handleSpeedToggle = useCallback(() => {
    const next = (speedIdx + 1) % SPEED_OPTIONS.length;
    setSpeedIdx(next);
    if (audioRef.current) audioRef.current.playbackRate = SPEED_OPTIONS[next];
  }, [speedIdx]);

  const handleSeek = useCallback((ratio: number) => {
    if (!audioRef.current) return;
    const dur = isActive ? useAudioPlayerStore.getState().track?.durationMs ?? durationMs : durationMs;
    if (dur === 0) return;
    const ms = dur * ratio;
    audioRef.current.currentTime = ms / 1000;
    storeSetCurrentMs(ms);
  }, [isActive, durationMs, storeSetCurrentMs]);

  const handleDownload = useCallback(async () => {
    const url = urlRef.current ?? await resolveAudioUrl(attachment);
    if (!url) return;
    const a = document.createElement("a");
    a.href = url;
    a.download = attachment.name;
    a.target = "_blank";
    a.click();
  }, [attachment]);

  const displayTime = playing || currentMs > 0
    ? formatTime(currentMs)
    : formatTime(durationMs);

  return (
    <div className="min-w-[220px] max-w-[320px]">
      <div className="flex items-center gap-2.5 py-1">
        <button
          onClick={togglePlay}
          disabled={loading}
          className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-all"
          style={{
            background: "var(--accent-color-10, rgba(0,240,255,0.1))",
            boxShadow: playing ? "0 0 12px rgba(0,240,255,0.2)" : "none",
          }}
        >
          {loading ? (
            <div className="w-3.5 h-3.5 border-2 border-[var(--accent-color)] border-t-transparent rounded-full animate-spin" />
          ) : (
            <Icon icon={playing ? Pause : Play} size={14} className="text-[var(--accent-color)]" />
          )}
        </button>

        <WaveformView
          waveform={bars}
          progress={progress}
          height={36}
          barMinWidth={2.5}
          barGap={1.5}
          barRadius={1.5}
          filledColor="#00F0FF"
          unfilledColor="rgba(71,86,105,0.35)"
          className="flex-1"
          onSeek={audioRef.current ? handleSeek : undefined}
        />

        <button
          onClick={handleSpeedToggle}
          className="text-[10px] font-semibold px-1.5 py-0.5 rounded shrink-0 transition-colors"
          style={{ background: "var(--bg-tertiary)", color: "var(--text-secondary, #94A3B8)" }}
        >
          {speed}x
        </button>
      </div>

      <div className="flex items-center gap-1.5 pl-[46px] pr-1 -mt-0.5 pb-0.5">
        <span className="text-[10px] text-text-disabled font-mono shrink-0">
          {displayTime}{durationMs > 0 && (playing || currentMs > 0) ? ` / ${formatTime(durationMs)}` : ""}
        </span>
        <span className="text-[10px] text-text-disabled truncate flex-1">
          {attachment.name} · {formatSize(attachment.sizeBytes)}
        </span>
        <button
          onClick={handleDownload}
          className="p-0.5 rounded hover:bg-[var(--bg-tertiary)] transition-colors shrink-0"
        >
          <Icon icon={Download} size={10} className="text-text-disabled" />
        </button>
      </div>
    </div>
  );
}
