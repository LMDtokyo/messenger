"use client";

import { useRef, useEffect, memo } from "react";

interface FractalAvatarProps {
  fingerprint: string;
  size?: number;
  className?: string;
}

function hashCode(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash + str.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

function fingerprintToColors(fp: string): [string, string, string] {
  const h = hashCode(fp);
  const hue1 = h % 360;
  const hue2 = (h * 7 + 137) % 360;
  const lBg = 8 + (h % 5);
  return [
    `hsl(${hue1}, 65%, 55%)`,
    `hsl(${hue2}, 55%, 42%)`,
    `hsl(${hue1}, 20%, ${lBg}%)`,
  ];
}

function drawFractal(ctx: CanvasRenderingContext2D, fp: string, size: number) {
  const h = hashCode(fp);
  const [c1, c2, bg] = fingerprintToColors(fp);

  const r = size * 0.08;
  ctx.beginPath();
  ctx.roundRect(0, 0, size, size, r);
  ctx.fillStyle = bg;
  ctx.fill();

  const gridSize = 5;
  const pad = size * 0.1;
  const inner = size - pad * 2;
  const cellSize = inner / gridSize;
  const seed = h;

  ctx.fillStyle = c1;
  for (let row = 0; row < gridSize; row++) {
    for (let col = 0; col < Math.ceil(gridSize / 2); col++) {
      const bit = (seed >> ((row * 3 + col) % 30)) & 1;
      if (bit) {
        fillCell(ctx, pad, col, row, cellSize, 0.9);
        fillCell(ctx, pad, gridSize - 1 - col, row, cellSize, 0.9);
      }
    }
  }

  const h2 = hashCode(fp + "salt");
  ctx.fillStyle = c2;
  for (let row = 0; row < gridSize; row++) {
    for (let col = 0; col < Math.ceil(gridSize / 2); col++) {
      const bit = (h2 >> ((row * 3 + col) % 30)) & 1;
      if (bit) {
        fillCell(ctx, pad, col, row, cellSize, 0.55);
        fillCell(ctx, pad, gridSize - 1 - col, row, cellSize, 0.55);
      }
    }
  }
}

function fillCell(
  ctx: CanvasRenderingContext2D,
  pad: number,
  col: number,
  row: number,
  cellSize: number,
  scale: number
) {
  const offset = (cellSize * (1 - scale)) / 2;
  const s = cellSize * scale;
  const r = s * 0.15;
  const x = pad + col * cellSize + offset;
  const y = pad + row * cellSize + offset;
  ctx.beginPath();
  ctx.roundRect(x, y, s, s, r);
  ctx.fill();
}

export const FractalAvatar = memo(function FractalAvatar({ fingerprint, size = 40, className }: FractalAvatarProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.scale(dpr, dpr);

    drawFractal(ctx, fingerprint, size);
  }, [fingerprint, size]);

  return (
    <canvas
      ref={canvasRef}
      width={size}
      height={size}
      style={{ width: size, height: size, borderRadius: "35%" }}
      className={className ?? ""}
    />
  );
});
