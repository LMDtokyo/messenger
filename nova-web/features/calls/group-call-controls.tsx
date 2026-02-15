"use client";

import { motion } from "framer-motion";
import { Icon } from "@shared/ui/icon";
import { PRESS_TAP, ORGANIC_SPRING } from "@shared/config/motion";
import { Mic, MicOff, PhoneOff, Users } from "lucide-react";

interface GroupCallControlsProps {
  isMuted: boolean;
  participantCount: number;
  onToggleMic: () => void;
  onLeave: () => void;
}

export function GroupCallControls({
  isMuted,
  participantCount,
  onToggleMic,
  onLeave,
}: GroupCallControlsProps) {
  return (
    <div className="h-24 flex items-center justify-center gap-5 shrink-0 pb-6">
      <ControlBtn
        icon={isMuted ? MicOff : Mic}
        active={!isMuted}
        onClick={onToggleMic}
        label={isMuted ? "Выключен" : "Микрофон"}
      />

      <motion.button
        whileTap={PRESS_TAP}
        transition={ORGANIC_SPRING}
        onClick={onLeave}
        className="w-16 h-16 rounded-full bg-nova-red flex items-center justify-center"
        style={{ boxShadow: "0 4px 20px rgba(239,68,68,0.3)" }}
      >
        <Icon icon={PhoneOff} size={24} className="text-white" />
      </motion.button>

      <div className="flex flex-col items-center gap-1.5">
        <div className="w-14 h-14 rounded-xl flex items-center justify-center bg-[var(--bg-tertiary)]"
          style={{ border: "1px solid var(--border-primary)" }}
        >
          <Icon icon={Users} size={22} className="text-text-secondary" />
        </div>
        <span className="text-[11px] text-text-secondary">{participantCount}</span>
      </div>
    </div>
  );
}

function ControlBtn({
  icon: BtnIcon,
  active,
  onClick,
  label,
}: {
  icon: typeof Mic;
  active: boolean;
  onClick: () => void;
  label: string;
}) {
  return (
    <button onClick={onClick} className="flex flex-col items-center gap-1.5">
      <motion.div
        whileTap={PRESS_TAP}
        transition={ORGANIC_SPRING}
        className={`w-14 h-14 rounded-xl flex items-center justify-center transition-colors ${
          active
            ? "bg-[var(--bg-tertiary)] text-text-primary"
            : "bg-[var(--bg-tertiary)]/50 text-text-disabled"
        }`}
        style={{ border: "1px solid var(--border-primary)" }}
      >
        <Icon icon={BtnIcon} size={22} />
      </motion.div>
      <span className="text-[11px] text-text-secondary">{label}</span>
    </button>
  );
}
