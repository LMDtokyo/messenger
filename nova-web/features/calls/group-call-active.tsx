"use client";

import { useMemo } from "react";
import { motion } from "framer-motion";
import { Icon } from "@shared/ui/icon";
import { useGroupCallStore } from "@shared/stores/group-call-store";
import { ParticipantGrid } from "./participant-grid";
import { MobileSpeakerLayout } from "./mobile-speaker-layout";
import { GroupCallControls } from "./group-call-controls";
import { ShieldCheck, Signal } from "lucide-react";
import type { QualityLevel } from "@shared/lib/bandwidth-estimator";

export function GroupCallActive() {
  const groupName = useGroupCallStore((s) => s.groupName);
  const participants = useGroupCallStore((s) => s.participants);
  const activeSpeaker = useGroupCallStore((s) => s.activeSpeaker);
  const localMuted = useGroupCallStore((s) => s.localMuted);
  const quality = useGroupCallStore((s) => s.quality);
  const elapsed = useGroupCallStore((s) => s.elapsed);
  const status = useGroupCallStore((s) => s.status);
  const leaveCall = useGroupCallStore((s) => s.leaveCall);
  const toggleMic = useGroupCallStore((s) => s.toggleMic);

  const elapsedStr = useMemo(() => {
    const m = Math.floor(elapsed / 60);
    const s = elapsed % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }, [elapsed]);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[60] flex flex-col bg-[var(--bg-primary)]"
    >
      <header className="h-12 px-4 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 px-2.5 py-1 rounded-full bg-nova-mint/10 border border-nova-mint/20">
            <ShieldCheck className="w-3 h-3 text-nova-mint" />
            <span className="text-xs text-nova-mint font-medium">E2E</span>
          </div>
          <span className="text-xs text-text-secondary font-mono">{elapsedStr}</span>
          <QualityBadge quality={quality} />
        </div>
        <span className="text-sm text-text-primary font-medium truncate max-w-[40%]">
          {groupName}
        </span>
      </header>

      {status === "reconnecting" ? (
        <div className="flex-1 flex items-center justify-center">
          <motion.p
            animate={{ opacity: [0.4, 1, 0.4] }}
            transition={{ repeat: Infinity, duration: 1.5 }}
            className="text-sm text-text-secondary"
          >
            Переподключение...
          </motion.p>
        </div>
      ) : (
        <>
          <div className="flex-1 overflow-auto hidden md:block">
            <ParticipantGrid
              participants={participants}
              activeSpeaker={activeSpeaker}
              maxVisualizers={4}
            />
          </div>
          <div className="flex-1 md:hidden">
            <MobileSpeakerLayout
              participants={participants}
              activeSpeaker={activeSpeaker}
              isMuted={localMuted}
              onToggleMic={toggleMic}
              onLeave={leaveCall}
            />
          </div>
        </>
      )}

      <div className="hidden md:block">
        <GroupCallControls
          isMuted={localMuted}
          participantCount={participants.length}
          onToggleMic={toggleMic}
          onLeave={leaveCall}
        />
      </div>
    </motion.div>
  );
}

const QUALITY_COLORS: Record<QualityLevel, string> = {
  hd: "text-nova-mint",
  normal: "text-[var(--accent-color)]",
  economy: "text-nova-amber",
};

function QualityBadge({ quality }: { quality: QualityLevel }) {
  return (
    <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--bg-tertiary)]">
      <Signal className={`w-3 h-3 ${QUALITY_COLORS[quality]}`} />
      <span className={`text-[10px] font-medium uppercase ${QUALITY_COLORS[quality]}`}>
        {quality}
      </span>
    </div>
  );
}
