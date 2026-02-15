"use client";

import { useMemo } from "react";
import { AnimatePresence } from "framer-motion";
import { ParticipantCell } from "./participant-cell";
import type { GroupParticipant } from "@shared/stores/group-call-store";

interface ParticipantGridProps {
  participants: GroupParticipant[];
  activeSpeaker: string | null;
  maxVisualizers?: number;
}

function getGridCols(count: number): number {
  if (count <= 2) return 2;
  if (count <= 4) return 2;
  if (count <= 9) return 3;
  return 3;
}

function getCellSize(count: number, containerWidth: number): number {
  const cols = getGridCols(count);
  const gap = 12;
  return Math.floor((containerWidth - gap * (cols - 1)) / cols);
}

export function ParticipantGrid({
  participants,
  activeSpeaker,
  maxVisualizers = 4,
}: ParticipantGridProps) {
  const cols = useMemo(() => getGridCols(participants.length), [participants.length]);

  const visualizerFps = useMemo(() => {
    const sorted = [...participants]
      .sort((a, b) => b.amplitude - a.amplitude)
      .slice(0, maxVisualizers)
      .map((p) => p.fingerprint);

    if (activeSpeaker && !sorted.includes(activeSpeaker)) {
      sorted.pop();
      sorted.unshift(activeSpeaker);
    }
    return new Set(sorted);
  }, [participants, activeSpeaker, maxVisualizers]);

  return (
    <div
      className="w-full grid gap-3 p-4"
      style={{
        gridTemplateColumns: `repeat(${cols}, 1fr)`,
      }}
    >
      <AnimatePresence mode="popLayout">
        {participants.map((p) => (
          <ParticipantCell
            key={p.fingerprint}
            participant={p}
            isActiveSpeaker={p.fingerprint === activeSpeaker}
            showVisualizer={visualizerFps.has(p.fingerprint)}
            size={180}
          />
        ))}
      </AnimatePresence>
    </div>
  );
}
