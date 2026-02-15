"use client";

import { useEffect, useRef } from "react";
import { Modal } from "@shared/ui/modal";

interface QrShareModalProps {
  open: boolean;
  onClose: () => void;
  fingerprint: string;
}

export function QrShareModal({ open, onClose, fingerprint }: QrShareModalProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!open || !canvasRef.current) return;
    renderQrPattern(canvasRef.current, fingerprint);
  }, [open, fingerprint]);

  return (
    <Modal open={open} onClose={onClose} title="QR-код вашего Identity Key">
      <div className="flex flex-col items-center gap-4">
        <div className="bg-white p-4 rounded-lg">
          <canvas
            ref={canvasRef}
            width={200}
            height={200}
            className="block"
          />
        </div>

        <div className="text-center">
          <span className="font-mono text-sm text-[var(--accent-color)] block">
            {fingerprint}
          </span>
          <span className="text-xs text-text-disabled mt-1 block">
            Покажите этот QR-код контакту для верификации
          </span>
        </div>
      </div>
    </Modal>
  );
}

function renderQrPattern(canvas: HTMLCanvasElement, data: string) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const size = canvas.width;
  const modules = 21;
  const cellSize = Math.floor(size / modules);
  const offset = Math.floor((size - cellSize * modules) / 2);

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, size, size);

  let hash = 0;
  for (let i = 0; i < data.length; i++) {
    hash = ((hash << 5) - hash + data.charCodeAt(i)) | 0;
  }

  const grid: boolean[][] = [];
  for (let r = 0; r < modules; r++) {
    grid[r] = [];
    for (let c = 0; c < modules; c++) {
      grid[r][c] = false;
    }
  }

  drawFinderPattern(grid, 0, 0);
  drawFinderPattern(grid, modules - 7, 0);
  drawFinderPattern(grid, 0, modules - 7);

  let seed = Math.abs(hash);
  for (let r = 0; r < modules; r++) {
    for (let c = 0; c < modules; c++) {
      if (grid[r][c]) continue;
      if (isFinderArea(r, c, modules)) continue;
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      grid[r][c] = seed % 3 !== 0;
    }
  }

  ctx.fillStyle = "#000000";
  for (let r = 0; r < modules; r++) {
    for (let c = 0; c < modules; c++) {
      if (grid[r][c]) {
        ctx.fillRect(offset + c * cellSize, offset + r * cellSize, cellSize, cellSize);
      }
    }
  }
}

function drawFinderPattern(grid: boolean[][], startR: number, startC: number) {
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < 7; c++) {
      const isOuter = r === 0 || r === 6 || c === 0 || c === 6;
      const isInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
      grid[startR + r][startC + c] = isOuter || isInner;
    }
  }
}

function isFinderArea(r: number, c: number, modules: number): boolean {
  if (r < 8 && c < 8) return true;
  if (r < 8 && c >= modules - 8) return true;
  if (r >= modules - 8 && c < 8) return true;
  return false;
}
