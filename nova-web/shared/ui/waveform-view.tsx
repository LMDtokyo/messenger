"use client";

import { useRef, useEffect, useCallback } from "react";

interface WaveformViewProps {
  waveform: number[];
  progress: number;
  filledColor?: string;
  unfilledColor?: string;
  height?: number;
  barMinWidth?: number;
  barGap?: number;
  barRadius?: number;
  className?: string;
  onSeek?: (ratio: number) => void;
}

export function WaveformView({
  waveform,
  progress,
  filledColor = "#00F0FF",
  unfilledColor = "rgba(71,86,105,0.4)",
  height = 32,
  barMinWidth = 2,
  barGap = 1.5,
  barRadius = 1.5,
  className,
  onSeek,
}: WaveformViewProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rafRef = useRef(0);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;

    if (w === 0 || h === 0) return;

    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const bars = waveform.length;
    if (bars === 0) return;

    const totalGap = barGap * (bars - 1);
    const barW = Math.max(barMinWidth, (w - totalGap) / bars);
    const actualGap = bars > 1 ? (w - barW * bars) / (bars - 1) : 0;
    const step = barW + actualGap;
    const padTop = 1;
    const padBot = 1;
    const maxH = h - padTop - padBot;

    for (let i = 0; i < bars; i++) {
      const x = i * step;
      const amp = waveform[i];
      const barH = Math.max(2, Math.round(amp * maxH));
      const y = h - padBot - barH;

      const barCenter = x + barW / 2;
      const filled = barCenter / w <= progress;

      ctx.fillStyle = filled ? filledColor : unfilledColor;

      const r = Math.min(barRadius, barW / 2, barH / 2);
      if (r > 0 && typeof ctx.roundRect === "function") {
        ctx.beginPath();
        ctx.roundRect(x, y, barW, barH, r);
        ctx.fill();
      } else {
        ctx.fillRect(x, y, barW, barH);
      }
    }
  }, [waveform, progress, filledColor, unfilledColor, barMinWidth, barGap, barRadius]);

  useEffect(() => {
    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafRef.current);
  }, [draw]);

  const getRatio = useCallback((clientX: number) => {
    const container = containerRef.current;
    if (!container) return 0;
    const rect = container.getBoundingClientRect();
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  }, []);

  const handlePointerDown = useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    if (!onSeek) return;
    const container = containerRef.current;
    if (!container) return;
    container.setPointerCapture(e.pointerId);
    onSeek(getRatio(e.clientX));

    const onMove = (ev: PointerEvent) => onSeek(getRatio(ev.clientX));
    const onUp = () => {
      container.removeEventListener("pointermove", onMove);
      container.removeEventListener("pointerup", onUp);
    };
    container.addEventListener("pointermove", onMove);
    container.addEventListener("pointerup", onUp);
  }, [onSeek, getRatio]);

  return (
    <div
      ref={containerRef}
      className={`select-none touch-none ${onSeek ? "cursor-pointer" : ""} ${className ?? ""}`}
      style={{ height }}
      onPointerDown={handlePointerDown}
    >
      <canvas
        ref={canvasRef}
        className="block w-full h-full"
      />
    </div>
  );
}
