"use client";

import { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { Icon } from "@shared/ui/icon";
import { FractalAvatar } from "@shared/ui/fractal-avatar";
import { useCallStore } from "@shared/stores/call-store";
import { PRESS_TAP, ORGANIC_SPRING } from "@shared/config/motion";
import { VoiceVisualizer } from "./voice-visualizer";
import { CallQualityGlow } from "./call-quality-glow";
import {
  Mic, MicOff, PhoneOff, Minimize2, Maximize2, ShieldCheck, Signal,
} from "lucide-react";
import type { QualityLevel } from "@shared/lib/bandwidth-estimator";

export function ActiveCall() {
  const status = useCallStore((s) => s.status);
  const remoteFp = useCallStore((s) => s.remoteFp);
  const remoteName = useCallStore((s) => s.remoteName);
  const isMuted = useCallStore((s) => s.isMuted);
  const elapsed = useCallStore((s) => s.elapsed);
  const quality = useCallStore((s) => s.quality);
  const amplitude = useCallStore((s) => s.amplitude);
  const iceGathering = useCallStore((s) => s.iceGathering);
  const endCall = useCallStore((s) => s.endCall);
  const toggleMic = useCallStore((s) => s.toggleMic);
  const [pip, setPip] = useState(false);

  const elapsedStr = useMemo(() => {
    const m = Math.floor(elapsed / 60);
    const s = elapsed % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }, [elapsed]);

  if (!remoteFp) return null;

  if (pip) {
    return (
      <PipWindow
        fingerprint={remoteFp}
        name={remoteName ?? remoteFp.slice(0, 8)}
        elapsed={elapsedStr}
        quality={quality}
        amplitude={amplitude}
        onExpand={() => setPip(false)}
        onEnd={endCall}
      />
    );
  }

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
          <QualityIndicator quality={quality} />
        </div>
        <button
          onClick={() => setPip(true)}
          className="p-2 rounded-xl hover:bg-[var(--bg-tertiary)] transition-colors"
        >
          <Icon icon={Minimize2} size={16} className="text-text-secondary" />
        </button>
      </header>

      <div className="flex-1 flex flex-col items-center justify-center gap-6">
        {status === "connecting" || status === "reconnecting" ? (
          <ConnectingState fingerprint={remoteFp} status={status} />
        ) : (
          <>
            <CallQualityGlow quality={quality} amplitude={amplitude} size={220}>
              <VoiceVisualizer amplitude={amplitude} quality={quality} gathering={iceGathering} size={200} />
            </CallQualityGlow>
            <div className="text-center">
              <h2 className="text-lg font-medium text-text-primary">
                {remoteName ?? remoteFp.slice(0, 8)}
              </h2>
              <span className="text-sm text-text-secondary">{elapsedStr}</span>
            </div>
          </>
        )}
      </div>

      <div className="h-24 flex items-center justify-center gap-5 shrink-0 pb-6">
        <ControlButton
          icon={isMuted ? MicOff : Mic}
          active={!isMuted}
          onClick={toggleMic}
          label={isMuted ? "Выключен" : "Микрофон"}
        />
        <motion.button
          whileTap={PRESS_TAP}
          transition={ORGANIC_SPRING}
          onClick={endCall}
          className="w-16 h-16 rounded-full bg-nova-red flex items-center justify-center"
          style={{ boxShadow: "0 4px 20px rgba(239,68,68,0.3)" }}
        >
          <Icon icon={PhoneOff} size={24} className="text-white" />
        </motion.button>
      </div>
    </motion.div>
  );
}

function ConnectingState({ fingerprint, status }: { fingerprint: string; status: string }) {
  return (
    <div className="flex flex-col items-center gap-4">
      <motion.div
        animate={{ scale: [1, 1.05, 1] }}
        transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
      >
        <FractalAvatar fingerprint={fingerprint} size={96} />
      </motion.div>
      <motion.p
        animate={{ opacity: [0.4, 1, 0.4] }}
        transition={{ repeat: Infinity, duration: 1.5 }}
        className="text-sm text-text-secondary"
      >
        {status === "reconnecting" ? "Переподключение..." : "Подключение..."}
      </motion.p>
    </div>
  );
}

function PipWindow({
  fingerprint, name, elapsed, quality, amplitude, onExpand, onEnd,
}: {
  fingerprint: string;
  name: string;
  elapsed: string;
  quality: QualityLevel;
  amplitude: number;
  onExpand: () => void;
  onEnd: () => void;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.8, y: 20 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.8, y: 20 }}
      drag
      dragMomentum={false}
      className="fixed bottom-6 right-6 z-[60] w-64 rounded-xl overflow-hidden shadow-2xl cursor-move"
      style={{ background: "var(--bg-secondary)", border: "1px solid var(--border-primary)" }}
    >
      <div className="h-36 flex items-center justify-center relative bg-[var(--bg-primary)]">
        <CallQualityGlow quality={quality} amplitude={amplitude} size={64}>
          <FractalAvatar fingerprint={fingerprint} size={48} />
        </CallQualityGlow>
        <span className="absolute top-2 left-2 text-xs text-nova-mint bg-[var(--bg-primary)]/60 px-1.5 py-0.5 rounded-lg font-mono">
          {elapsed}
        </span>
      </div>
      <div className="flex items-center justify-between px-3 py-2.5">
        <span className="text-xs text-text-primary truncate">{name}</span>
        <div className="flex items-center gap-1.5">
          <button
            onClick={onExpand}
            className="p-1 rounded-lg hover:bg-[var(--bg-tertiary)] transition-colors"
          >
            <Icon icon={Maximize2} size={14} className="text-text-secondary" />
          </button>
          <button
            onClick={onEnd}
            className="p-1 rounded-lg bg-nova-red/20 hover:bg-nova-red/30 transition-colors"
          >
            <Icon icon={PhoneOff} size={14} className="text-nova-red" />
          </button>
        </div>
      </div>
    </motion.div>
  );
}

function ControlButton({
  icon: BtnIcon, active, onClick, label,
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

const QUALITY_COLORS: Record<QualityLevel, string> = {
  hd: "text-nova-mint",
  normal: "text-[var(--accent-color)]",
  economy: "text-nova-amber",
};

function QualityIndicator({ quality }: { quality: QualityLevel }) {
  return (
    <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-[var(--bg-tertiary)]">
      <Signal className={`w-3 h-3 ${QUALITY_COLORS[quality]}`} />
      <span className={`text-[10px] font-medium uppercase ${QUALITY_COLORS[quality]}`}>
        {quality}
      </span>
    </div>
  );
}
