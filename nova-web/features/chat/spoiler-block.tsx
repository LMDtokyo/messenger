"use client";

import { useState } from "react";
import type { SpoilerMark } from "@entities/message/types";

interface SpoilerBlockProps {
  content: string;
  marks: SpoilerMark[];
}

interface Segment {
  text: string;
  spoiler: boolean;
  idx: number;
}

export function SpoilerBlock({ content, marks }: SpoilerBlockProps) {
  const [revealed, setRevealed] = useState<Set<number>>(new Set());

  const sorted = [...marks]
    .filter((m) => m.type === "text")
    .sort((a, b) => a.start - b.start);

  const segments: Segment[] = [];
  let cursor = 0;

  for (let i = 0; i < sorted.length; i++) {
    const mark = sorted[i];
    const start = Math.max(mark.start, cursor);
    const end = Math.min(mark.end, content.length);
    if (start > end) continue;

    if (start > cursor) {
      segments.push({ text: content.slice(cursor, start), spoiler: false, idx: -1 });
    }
    segments.push({ text: content.slice(start, end), spoiler: true, idx: i });
    cursor = end;
  }

  if (cursor < content.length) {
    segments.push({ text: content.slice(cursor), spoiler: false, idx: -1 });
  }

  const toggle = (idx: number) => {
    setRevealed((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  return (
    <p className="leading-relaxed" style={{ color: "var(--text-primary)" }}>
      {segments.map((seg, i) =>
        seg.spoiler ? (
          <span
            key={i}
            role="button"
            tabIndex={0}
            onClick={() => toggle(seg.idx)}
            onKeyDown={(e) => e.key === "Enter" && toggle(seg.idx)}
            className="cursor-pointer rounded-sm px-0.5 transition-all duration-300"
            style={{
              filter: revealed.has(seg.idx) ? "none" : "blur(6px)",
              WebkitUserSelect: revealed.has(seg.idx) ? "auto" : "none",
              userSelect: revealed.has(seg.idx) ? "auto" : "none",
              background: revealed.has(seg.idx) ? "transparent" : "var(--bg-tertiary)",
            }}
          >
            {seg.text}
          </span>
        ) : (
          <span key={i}>{seg.text}</span>
        )
      )}
    </p>
  );
}
