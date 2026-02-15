"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Icon } from "@shared/ui/icon";
import { Smartphone, Monitor, ShieldCheck, ArrowRight, Check } from "lucide-react";

interface DeviceSyncScreenProps {
  open: boolean;
  onComplete: () => void;
}

const SYNC_STAGES = [
  { label: "Установка защищённого канала", duration: 1500 },
  { label: "Перенос ключей идентификации", duration: 2000 },
  { label: "Синхронизация сессий", duration: 1500 },
  { label: "Верификация целостности", duration: 1000 },
];

export function DeviceSyncScreen({ open, onComplete }: DeviceSyncScreenProps) {
  const [stage, setStage] = useState(0);
  const [progress, setProgress] = useState(0);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!open) {
      setStage(0);
      setProgress(0);
      setDone(false);
      return;
    }

    const progressInterval = setInterval(() => {
      setProgress((p) => Math.min(p + 0.8, 100));
    }, 60);

    let stageTimeout: NodeJS.Timeout;
    let accumulated = 0;

    SYNC_STAGES.forEach((s, i) => {
      accumulated += s.duration;
      setTimeout(() => setStage(i + 1), accumulated);
    });

    const doneTimeout = setTimeout(() => {
      setDone(true);
      setProgress(100);
      clearInterval(progressInterval);
      setTimeout(onComplete, 2000);
    }, accumulated + 500);

    return () => {
      clearInterval(progressInterval);
      clearTimeout(doneTimeout);
    };
  }, [open, onComplete]);

  const qrData = "nova://sync/ed25519/7f3a9c2e1d...";

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[var(--bg-primary)]/98 backdrop-blur-xl"
        >
          <div className="w-full max-w-md mx-4 flex flex-col items-center gap-8">
            <div className="flex items-center gap-6">
              <DeviceIcon icon={Monitor} label="Текущее" active />
              <motion.div
                animate={{ x: [0, 4, 0] }}
                transition={{ repeat: Infinity, duration: 1 }}
              >
                <Icon icon={ArrowRight} size={20} className="text-[var(--accent-color)]" />
              </motion.div>
              <DeviceIcon icon={Smartphone} label="Новое" active={stage >= 2} />
            </div>

            <div className="text-center">
              <h2 className="text-sm font-medium text-text-primary">
                {done ? "Синхронизация завершена" : "Transferring Identity..."}
              </h2>
              <p className="text-xs text-text-secondary mt-1">
                {done
                  ? "Все ключи успешно перенесены"
                  : "Сканируйте QR-код на новом устройстве"}
              </p>
            </div>

            {!done && (
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="w-48 h-48 bg-white rounded-lg p-3 flex items-center justify-center"
              >
                <QrPlaceholder data={qrData} />
              </motion.div>
            )}

            {done && (
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 300, damping: 20 }}
                className="w-16 h-16 rounded-full bg-nova-mint/20 flex items-center justify-center"
              >
                <Icon icon={Check} size={32} className="text-nova-mint" />
              </motion.div>
            )}

            <div className="w-full space-y-3">
              <div className="w-full h-1.5 bg-[var(--bg-tertiary)] rounded-full overflow-hidden">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-[var(--accent-color)] to-nova-mint"
                  animate={{ width: `${progress}%` }}
                  transition={{ duration: 0.3 }}
                />
              </div>

              <div className="space-y-2">
                {SYNC_STAGES.map((s, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <div
                      className={`w-5 h-5 rounded-full flex items-center justify-center text-xs ${
                        stage > i
                          ? "bg-nova-mint/20 text-nova-mint"
                          : stage === i
                          ? "bg-[var(--accent-color)]/20 text-[var(--accent-color)]"
                          : "bg-[var(--bg-tertiary)] text-text-disabled"
                      }`}
                    >
                      {stage > i ? "✓" : i + 1}
                    </div>
                    <span
                      className={`text-xs ${
                        stage >= i ? "text-text-primary" : "text-text-disabled"
                      }`}
                    >
                      {s.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2 px-3 py-2 rounded-full bg-nova-mint/10 border border-nova-mint/20">
              <Icon icon={ShieldCheck} size={12} className="text-nova-mint" />
              <span className="text-xs text-nova-mint">
                End-to-End Encrypted Transfer
              </span>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function DeviceIcon({
  icon: DevIcon,
  label,
  active,
}: {
  icon: typeof Monitor;
  label: string;
  active: boolean;
}) {
  return (
    <div className="flex flex-col items-center gap-2">
      <div
        className={`w-14 h-14 rounded-lg flex items-center justify-center transition-colors ${
          active ? "bg-[var(--accent-color)]/10 border border-[var(--accent-color)]/30" : "bg-[var(--bg-tertiary)] border border-nova-smoke/30"
        }`}
      >
        <Icon icon={DevIcon} size={24} className={active ? "text-[var(--accent-color)]" : "text-text-disabled"} />
      </div>
      <span className={`text-xs ${active ? "text-text-primary" : "text-text-disabled"}`}>
        {label}
      </span>
    </div>
  );
}

function QrPlaceholder({ data }: { data: string }) {
  return (
    <svg viewBox="0 0 100 100" className="w-full h-full">
      {Array.from({ length: 10 }, (_, row) =>
        Array.from({ length: 10 }, (_, col) => {
          const filled =
            (row < 3 && col < 3) ||
            (row < 3 && col > 6) ||
            (row > 6 && col < 3) ||
            Math.random() > 0.45;
          return filled ? (
            <rect
              key={`${row}-${col}`}
              x={col * 10}
              y={row * 10}
              width={9}
              height={9}
              fill="#121212"
              rx={1}
            />
          ) : null;
        })
      )}
    </svg>
  );
}
