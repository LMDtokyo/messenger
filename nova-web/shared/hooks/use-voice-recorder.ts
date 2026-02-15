"use client";

import { useState, useRef, useCallback, useEffect } from "react";

export interface VoiceRecorderState {
  status: "idle" | "requesting" | "recording" | "error";
  durationMs: number;
  waveform: number[];
  errorCode?: "permission_denied" | "not_supported" | "generic";
}

export interface VoiceRecordingResult {
  blob: Blob;
  file: File;
  durationMs: number;
  waveform: number[];
}

interface RecorderRefs {
  mediaRecorder: MediaRecorder | null;
  stream: MediaStream | null;
  audioCtx: AudioContext | null;
  analyser: AnalyserNode | null;
  timeDomain: Float32Array<ArrayBuffer> | null;
  chunks: Blob[];
  rawSamples: number[];
  startTime: number;
  rafId: number;
  timerInterval: ReturnType<typeof setInterval> | null;
  resolveStop: ((result: VoiceRecordingResult | null) => void) | null;
  mimeType: string;
}

const WAVEFORM_BARS = 50;
const MIN_DURATION_MS = 500;
const LIVE_BARS = 40;

function detectMimeType(): string | null {
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/ogg;codecs=opus",
    "audio/mp4",
  ];
  for (const mime of candidates) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return null;
}

function downsampleWaveform(raw: number[], targetBars: number): number[] {
  if (raw.length === 0) return Array(targetBars).fill(0);
  const bucketSize = Math.max(1, Math.floor(raw.length / targetBars));
  const buckets: number[] = [];
  for (let i = 0; i < targetBars; i++) {
    const start = i * bucketSize;
    const end = Math.min(start + bucketSize, raw.length);
    let max = 0;
    for (let j = start; j < end; j++) {
      if (raw[j] > max) max = raw[j];
    }
    buckets.push(max);
  }
  const globalMax = Math.max(...buckets, 0.001);
  return buckets.map((v) => v / globalMax);
}

function computeRms(data: Float32Array): number {
  let sum = 0;
  for (let i = 0; i < data.length; i++) {
    sum += data[i] * data[i];
  }
  return Math.min(1, Math.sqrt(sum / data.length) * 5);
}

export function useVoiceRecorder(
  maxDurationMs = 300_000,
): [VoiceRecorderState, { start: () => Promise<void>; stop: () => Promise<VoiceRecordingResult | null>; cancel: () => void }] {
  const [state, setState] = useState<VoiceRecorderState>({
    status: "idle",
    durationMs: 0,
    waveform: [],
  });

  const refs = useRef<RecorderRefs>({
    mediaRecorder: null,
    stream: null,
    audioCtx: null,
    analyser: null,
    timeDomain: null,
    chunks: [],
    rawSamples: [],
    startTime: 0,
    rafId: 0,
    timerInterval: null,
    resolveStop: null,
    mimeType: "",
  });

  const cleanup = useCallback(() => {
    const r = refs.current;
    if (r.rafId) cancelAnimationFrame(r.rafId);
    if (r.timerInterval) clearInterval(r.timerInterval);
    if (r.stream) {
      for (const track of r.stream.getTracks()) track.stop();
    }
    r.audioCtx?.close();
    r.mediaRecorder = null;
    r.stream = null;
    r.audioCtx = null;
    r.analyser = null;
    r.timeDomain = null;
    r.chunks = [];
    r.rawSamples = [];
    r.rafId = 0;
    r.timerInterval = null;
    r.resolveStop = null;
  }, []);

  useEffect(() => () => cleanup(), [cleanup]);

  const sampleWaveform = useCallback(() => {
    const r = refs.current;
    if (!r.analyser || !r.timeDomain) return;
    r.analyser.getFloatTimeDomainData(r.timeDomain);
    const rms = computeRms(r.timeDomain);
    r.rawSamples.push(rms);
    const tail = r.rawSamples.slice(-LIVE_BARS);
    setState((prev) => ({ ...prev, waveform: tail }));
    r.rafId = requestAnimationFrame(sampleWaveform);
  }, []);

  const start = useCallback(async () => {
    if (refs.current.mediaRecorder) return;
    if (typeof MediaRecorder === "undefined") {
      setState({ status: "error", durationMs: 0, waveform: [], errorCode: "not_supported" });
      return;
    }
    const mime = detectMimeType();
    if (!mime) {
      setState({ status: "error", durationMs: 0, waveform: [], errorCode: "not_supported" });
      return;
    }

    setState({ status: "requesting", durationMs: 0, waveform: [] });

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          sampleRate: 48000,
          channelCount: 1,
        },
      });

      const audioCtx = new AudioContext({ sampleRate: 48000 });
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.8;
      source.connect(analyser);

      const recorder = new MediaRecorder(stream, { mimeType: mime });
      const r = refs.current;
      r.stream = stream;
      r.audioCtx = audioCtx;
      r.analyser = analyser;
      r.timeDomain = new Float32Array(analyser.fftSize);
      r.mediaRecorder = recorder;
      r.chunks = [];
      r.rawSamples = [];
      r.startTime = Date.now();
      r.mimeType = recorder.mimeType || mime;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) r.chunks.push(e.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(r.chunks, { type: r.mimeType });
        const durationMs = Date.now() - r.startTime;
        const resolve = r.resolveStop;

        if (durationMs < MIN_DURATION_MS || blob.size === 0) {
          cleanup();
          setState({ status: "idle", durationMs: 0, waveform: [] });
          resolve?.(null);
          return;
        }

        const waveform = downsampleWaveform(r.rawSamples, WAVEFORM_BARS);
        const ext = r.mimeType.includes("mp4") ? "m4a" : "webm";
        const file = new File([blob], `voice_${Date.now()}.${ext}`, { type: r.mimeType });
        const result: VoiceRecordingResult = { blob, file, durationMs, waveform };

        cleanup();
        setState({ status: "idle", durationMs: 0, waveform: [] });
        resolve?.(result);
      };

      recorder.start(250);

      r.timerInterval = setInterval(() => {
        const elapsed = Date.now() - r.startTime;
        setState((prev) => ({ ...prev, durationMs: elapsed }));
        if (elapsed >= maxDurationMs) {
          recorder.stop();
        }
      }, 100);

      r.rafId = requestAnimationFrame(sampleWaveform);
      setState({ status: "recording", durationMs: 0, waveform: [] });
    } catch (err) {
      cleanup();
      const code = (err as DOMException)?.name === "NotAllowedError"
        ? "permission_denied" as const
        : "generic" as const;
      setState({ status: "error", durationMs: 0, waveform: [], errorCode: code });
    }
  }, [maxDurationMs, sampleWaveform, cleanup]);

  const stop = useCallback((): Promise<VoiceRecordingResult | null> => {
    return new Promise((resolve) => {
      const r = refs.current;
      if (!r.mediaRecorder || r.mediaRecorder.state === "inactive") {
        resolve(null);
        return;
      }
      r.resolveStop = resolve;
      if (r.rafId) cancelAnimationFrame(r.rafId);
      if (r.timerInterval) clearInterval(r.timerInterval);
      r.mediaRecorder.stop();
    });
  }, []);

  const cancel = useCallback(() => {
    const r = refs.current;
    if (r.mediaRecorder && r.mediaRecorder.state !== "inactive") {
      r.resolveStop = null;
      r.mediaRecorder.onstop = null;
      r.mediaRecorder.stop();
    }
    cleanup();
    setState({ status: "idle", durationMs: 0, waveform: [] });
  }, [cleanup]);

  return [state, { start, stop, cancel }];
}
