"use client";

import { motion } from "framer-motion";
import { FractalAvatar } from "@shared/ui/fractal-avatar";
import { CallQualityGlow } from "./call-quality-glow";
import { SpeakingRing } from "./speaking-ring";
import { VoiceVisualizer } from "./voice-visualizer";
import { MicOff } from "lucide-react";
import type { GroupParticipant } from "@shared/stores/group-call-store";

interface ParticipantCellProps {
  participant: GroupParticipant;
  isActiveSpeaker: boolean;
  showVisualizer: boolean;
  size: number;
}

export function ParticipantCell({
  participant,
  isActiveSpeaker,
  showVisualizer,
  size,
}: ParticipantCellProps) {
  const glowQuality = isActiveSpeaker ? "hd" : "normal";
  const avatarSize = Math.round(size * 0.5);
  const vizSize = Math.round(size * 0.7);

  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9 }}
      className="relative flex flex-col items-center justify-center gap-2 rounded-3xl bg-[var(--bg-secondary)] p-4"
      style={{ border: "1px solid var(--border-primary)" }}
    >
      {participant.muted && (
        <div className="absolute top-2 right-2 w-5 h-5 rounded-full bg-nova-red/20 flex items-center justify-center">
          <MicOff className="w-3 h-3 text-nova-red" />
        </div>
      )}

      <SpeakingRing
        active={isActiveSpeaker}
        amplitude={participant.amplitude}
        size={showVisualizer ? vizSize : avatarSize + 16}
      >
        {showVisualizer ? (
          <CallQualityGlow quality={glowQuality} amplitude={participant.amplitude} size={vizSize}>
            <VoiceVisualizer
              amplitude={participant.amplitude}
              quality={glowQuality}
              size={vizSize - 20}
            />
          </CallQualityGlow>
        ) : (
          <CallQualityGlow quality={glowQuality} amplitude={participant.amplitude} size={avatarSize + 16}>
            <FractalAvatar fingerprint={participant.fingerprint} size={avatarSize} />
          </CallQualityGlow>
        )}
      </SpeakingRing>

      <span className="text-xs text-text-primary truncate max-w-full">
        {participant.name}
      </span>
    </motion.div>
  );
}
