"use client";

import { create } from "zustand";

export interface AudioTrack {
  id: string;
  name: string;
  durationMs: number;
  isVoice: boolean;
  waveform?: number[];
  chatId?: string;
  sizeBytes?: number;
}

interface AudioPlayerState {
  track: AudioTrack | null;
  playing: boolean;
  currentMs: number;
  loading: boolean;
  speed: number;
  waveformCache: Map<string, number[]>;
}

interface AudioPlayerActions {
  play: (track: AudioTrack, audio: HTMLAudioElement) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
  seek: (ms: number) => void;
  setSpeed: (speed: number) => void;
  setCurrentMs: (ms: number) => void;
  setLoading: (loading: boolean) => void;
  setPlaying: (playing: boolean) => void;
  cacheWaveform: (id: string, waveform: number[]) => void;
  updateTrackWaveform: (waveform: number[]) => void;
  updateTrackDuration: (durationMs: number) => void;
}

let globalAudio: HTMLAudioElement | null = null;
let globalCleanup: (() => void) | null = null;

export function getGlobalAudio(): HTMLAudioElement | null {
  return globalAudio;
}

export function registerGlobalAudio(
  audio: HTMLAudioElement,
  cleanup: () => void,
) {
  if (globalAudio && globalAudio !== audio && globalCleanup) {
    globalCleanup();
  }
  globalAudio = audio;
  globalCleanup = cleanup;
}

export function clearGlobalAudio(audio: HTMLAudioElement) {
  if (globalAudio === audio) {
    globalAudio = null;
    globalCleanup = null;
  }
}

export const useAudioPlayerStore = create<AudioPlayerState & AudioPlayerActions>(
  (set, get) => ({
    track: null,
    playing: false,
    currentMs: 0,
    loading: false,
    speed: 1,
    waveformCache: new Map(),

    play: (track, audio) => {
      if (globalAudio && globalAudio !== audio && globalCleanup) {
        globalCleanup();
      }
      globalAudio = audio;
      const cached = get().waveformCache.get(track.id);
      const enriched = cached && !track.waveform ? { ...track, waveform: cached } : track;
      set({ track: enriched, playing: true, currentMs: 0, loading: false });
    },

    pause: () => {
      globalAudio?.pause();
      set({ playing: false });
    },

    resume: () => {
      globalAudio?.play().catch(() => set({ playing: false }));
      set({ playing: true });
    },

    stop: () => {
      if (globalAudio) {
        globalAudio.pause();
        globalAudio.currentTime = 0;
      }
      set({ track: null, playing: false, currentMs: 0, loading: false, speed: 1 });
      globalAudio = null;
      globalCleanup = null;
    },

    seek: (ms) => {
      if (globalAudio) {
        globalAudio.currentTime = ms / 1000;
      }
      set({ currentMs: ms });
    },

    setSpeed: (speed) => {
      if (globalAudio) globalAudio.playbackRate = speed;
      set({ speed });
    },

    setCurrentMs: (currentMs) => set({ currentMs }),

    setLoading: (loading) => set({ loading }),

    setPlaying: (playing) => set({ playing }),

    cacheWaveform: (id, waveform) => {
      const cache = new Map(get().waveformCache);
      cache.set(id, waveform);
      set({ waveformCache: cache });
    },

    updateTrackWaveform: (waveform) => {
      const track = get().track;
      if (track) set({ track: { ...track, waveform } });
    },

    updateTrackDuration: (durationMs) => {
      const track = get().track;
      if (track && durationMs > 0) set({ track: { ...track, durationMs } });
    },
  }),
);
