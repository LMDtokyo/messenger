"use client";

import { useState } from "react";
import { Eye } from "lucide-react";

interface MediaPreviewProps {
  src: string;
  alt?: string;
  censored?: boolean;
  width?: number;
  height?: number;
}

export function MediaPreview({
  src,
  alt,
  censored = false,
  width,
  height,
}: MediaPreviewProps) {
  const [revealed, setRevealed] = useState(!censored);

  return (
    <div
      className="relative inline-block overflow-hidden rounded-lg"
      style={{ width, height }}
    >
      <img
        src={src}
        alt={alt ?? ""}
        className="w-full h-full object-cover transition-all duration-300"
        style={{ filter: revealed ? "none" : "blur(20px)" }}
        draggable={false}
      />
      {!revealed && (
        <button
          onClick={() => setRevealed(true)}
          className="absolute inset-0 flex items-center justify-center bg-black/40 cursor-pointer"
        >
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/60 text-white text-xs">
            <Eye className="w-3.5 h-3.5" />
            <span>Показать</span>
          </div>
        </button>
      )}
    </div>
  );
}
