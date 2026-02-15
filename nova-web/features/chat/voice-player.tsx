"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { Icon } from "@shared/ui/icon";
import { Play, Pause } from "lucide-react";
import { WaveformView } from "@shared/ui/waveform-view";
import { getAttachmentBlob, saveAttachment } from "@shared/lib/db";
import { api } from "@shared/lib/api";
import { useAudioPlayerStore, registerGlobalAudio } from "@shared/stores/audio-player-store";
import type { Attachment } from "@entities/message/types";

function formatTime(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${sec.toString().padStart(2, "0")}`;
}

const SPEED_OPTIONS = [1, 1.5, 2] as const;
const WAVEFORM_BARS = 50;

export async function resolveAudioUrl(att: Attachment): Promise<string | null> {
  const cached = await getAttachmentBlob(att.id);
  if (cached) return URL.createObjectURL(cached);
  if (att.mediaId) {
    try {
      const { downloadUrl } = await api.media.requestDownload(att.mediaId);
      const resp = await fetch(downloadUrl);
      if (!resp.ok) return null;
      const blob = await resp.blob();
      await saveAttachment({
        id: att.id,
        messageId: att.mediaId,
        chatId: "",
        name: att.name,
        mimeType: att.mimeType,
        sizeBytes: att.sizeBytes,
        blob,
        createdAt: Date.now(),
      });
      return URL.createObjectURL(blob);
    } catch {
      return null;
    }
  }
  return null;
}

interface VoicePlayerProps {
  attachment: Attachment;
  isOwn: boolean;
}

export function VoicePlayer({ attachment, isOwn }: VoicePlayerProps) {
  const globalTrackId = useAudioPlayerStore((s) => s.track?.id);
  const globalPlaying = useAudioPlayerStore((s) => s.playing);
  const globalCurrentMs = useAudioPlayerStore((s) => s.currentMs);
  const globalDurationMs = useAudioPlayerStore((s) => s.track?.durationMs);
  const storePlay = useAudioPlayerStore((s) => s.play);
  const storeSetCurrentMs = useAudioPlayerStore((s) => s.setCurrentMs);
  const storeSetPlaying = useAudioPlayerStore((s) => s.setPlaying);

  const isActive = globalTrackId === attachment.id;
  const playing = isActive && globalPlaying;
  const currentMs = isActive ? globalCurrentMs : 0;

  const [loading, setLoading] = useState(false);
  const [speedIdx, setSpeedIdx] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urlRef = useRef<string | null>(null);

  const durationMs = (isActive && globalDurationMs ? globalDurationMs : null) ?? attachment.durationMs ?? 0;
  const waveform = attachment.waveform ?? Array(WAVEFORM_BARS).fill(0.3);
  const speed = SPEED_OPTIONS[speedIdx];
  const progress = durationMs > 0 ? Math.min(1, currentMs / durationMs) : 0;

  useEffect(() => {
    const attId = attachment.id;
    return () => {
      const audio = audioRef.current;
      if (audio) {
        audio.onended = null;
        audio.ontimeupdate = null;
        audio.onloadedmetadata = null;
      }
      audioRef.current = null;
      const currentTrack = useAudioPlayerStore.getState().track;
      if (urlRef.current && currentTrack?.id !== attId) {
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
      if (!url) {
        setLoading(false);
        return;
      }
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
          const store = useAudioPlayerStore.getState();
          if (store.track?.id === attachment.id) {
            store.updateTrackDuration(audio!.duration * 1000);
          }
        }
      };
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
      isVoice: true,
      waveform: attachment.waveform,
    };

    try {
      await audio.play();
      storePlay(track, audio);
    } catch {
      storeSetPlaying(false);
    }
  }, [playing, attachment, speed, durationMs, storePlay, storeSetPlaying, storeSetCurrentMs]);

  const handleSpeedToggle = useCallback(() => {
    const next = (speedIdx + 1) % SPEED_OPTIONS.length;
    setSpeedIdx(next);
    if (audioRef.current) {
      audioRef.current.playbackRate = SPEED_OPTIONS[next];
    }
  }, [speedIdx]);

  const handleSeek = useCallback((ratio: number) => {
    if (!audioRef.current) return;
    const dur = isActive ? useAudioPlayerStore.getState().track?.durationMs ?? durationMs : durationMs;
    if (dur === 0) return;
    const ms = dur * ratio;
    audioRef.current.currentTime = ms / 1000;
    storeSetCurrentMs(ms);
  }, [isActive, durationMs, storeSetCurrentMs]);

  const displayTime = playing || currentMs > 0
    ? `${formatTime(currentMs)} / ${formatTime(durationMs)}`
    : formatTime(durationMs);

  return (
    <div className="flex items-center gap-2 py-1.5 min-w-[200px] max-w-[320px]">
      <button
        onClick={togglePlay}
        disabled={loading}
        className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 transition-all"
        style={{
          background: isOwn ? "rgba(var(--accent-color-rgb, 0,240,255), 0.1)" : "var(--bg-tertiary)",
          boxShadow: playing ? "0 0 12px rgba(0,240,255,0.2)" : "none",
        }}
      >
        {loading ? (
          <div className="w-3.5 h-3.5 border-2 border-[var(--accent-color)] border-t-transparent rounded-full animate-spin" />
        ) : (
          <Icon
            icon={playing ? Pause : Play}
            size={14}
            className="text-[var(--accent-color)]"
          />
        )}
      </button>

      <WaveformView
        waveform={waveform}
        progress={progress}
        height={32}
        barMinWidth={2}
        barGap={1}
        barRadius={1}
        filledColor="#00F0FF"
        unfilledColor="rgba(71,86,105,0.4)"
        className="flex-1"
        onSeek={audioRef.current ? handleSeek : undefined}
      />

      <span className="text-[10px] text-text-disabled font-mono shrink-0 min-w-[56px] text-right">
        {displayTime}
      </span>

      <button
        onClick={handleSpeedToggle}
        className="text-[10px] font-semibold px-1.5 py-0.5 rounded shrink-0 transition-colors"
        style={{ background: "var(--bg-tertiary)", color: "var(--text-secondary, #94A3B8)" }}
      >
        {speed}x
      </button>
    </div>
  );
}
