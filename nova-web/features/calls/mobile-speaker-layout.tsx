"use client";

import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { FractalAvatar } from "@shared/ui/fractal-avatar";
import { CallQualityGlow } from "./call-quality-glow";
import { SpeakingRing } from "./speaking-ring";
import { VoiceVisualizer } from "./voice-visualizer";
import { MicOff } from "lucide-react";
import { GroupCallControls } from "./group-call-controls";
import type { GroupParticipant } from "@shared/stores/group-call-store";

interface MobileSpeakerLayoutProps {
  participants: GroupParticipant[];
  activeSpeaker: string | null;
  isMuted: boolean;
  onToggleMic: () => void;
  onLeave: () => void;
}

export function MobileSpeakerLayout({
  participants,
  activeSpeaker,
  isMuted,
  onToggleMic,
  onLeave,
}: MobileSpeakerLayoutProps) {
  const [pinnedFp, setPinnedFp] = useState<string | null>(null);
  const mainFp = pinnedFp ?? activeSpeaker ?? participants[0]?.fingerprint ?? null;

  const mainParticipant = useMemo(
    () => participants.find((p) => p.fingerprint === mainFp) ?? null,
    [participants, mainFp],
  );

  const others = useMemo(
    () => participants.filter((p) => p.fingerprint !== mainFp),
    [participants, mainFp],
  );

  return (
    <div className="flex flex-col h-full">
      <div className="flex-1 flex items-center justify-center p-6">
        <AnimatePresence mode="wait">
          {mainParticipant && (
            <motion.div
              key={mainParticipant.fingerprint}
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="flex flex-col items-center gap-4"
            >
              <SpeakingRing
                active={mainParticipant.fingerprint === activeSpeaker}
                amplitude={mainParticipant.amplitude}
                size={200}
              >
                <CallQualityGlow
                  quality="hd"
                  amplitude={mainParticipant.amplitude}
                  size={200}
                >
                  <VoiceVisualizer
                    amplitude={mainParticipant.amplitude}
                    quality="hd"
                    size={180}
                  />
                </CallQualityGlow>
              </SpeakingRing>
              <div className="flex items-center gap-2">
                <span className="text-lg font-medium text-text-primary">
                  {mainParticipant.name}
                </span>
                {mainParticipant.muted && (
                  <MicOff className="w-4 h-4 text-nova-red" />
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {others.length > 0 && (
        <div className="h-20 px-4 pb-2 shrink-0">
          <div className="flex gap-3 overflow-x-auto scrollbar-hide">
            {others.map((p) => (
              <button
                key={p.fingerprint}
                onClick={() => setPinnedFp(
                  pinnedFp === p.fingerprint ? null : p.fingerprint,
                )}
                className="flex flex-col items-center gap-1 shrink-0"
              >
                <div className="relative">
                  <CallQualityGlow
                    quality={p.fingerprint === activeSpeaker ? "hd" : "normal"}
                    amplitude={p.amplitude}
                    size={48}
                  >
                    <FractalAvatar fingerprint={p.fingerprint} size={40} />
                  </CallQualityGlow>
                  {p.muted && (
                    <div className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-nova-red/30 flex items-center justify-center">
                      <MicOff className="w-2.5 h-2.5 text-nova-red" />
                    </div>
                  )}
                </div>
                <span className="text-[10px] text-text-secondary truncate w-12 text-center">
                  {p.name}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      <GroupCallControls
        isMuted={isMuted}
        participantCount={participants.length}
        onToggleMic={onToggleMic}
        onLeave={onLeave}
      />
    </div>
  );
}
