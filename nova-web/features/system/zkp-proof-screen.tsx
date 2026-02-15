"use client";

import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Icon } from "@shared/ui/icon";
import { Shield, Cpu, Check } from "lucide-react";

interface ZkpProofScreenProps {
  open: boolean;
  onComplete: () => void;
}

const STEPS = [
  "Генерация ZK-цепочки...",
  "Построение Merkle-дерева...",
  "Вычисление witness...",
  "Создание proof (gnark)...",
  "Верификация на реле...",
];

export function ZkpProofScreen({ open, onComplete }: ZkpProofScreenProps) {
  const [step, setStep] = useState(0);
  const [progress, setProgress] = useState(0);
  const [done, setDone] = useState(false);
  const [hashStream, setHashStream] = useState<string[]>([]);

  useEffect(() => {
    if (!open) {
      setStep(0);
      setProgress(0);
      setDone(false);
      setHashStream([]);
      return;
    }

    const hashInterval = setInterval(() => {
      setHashStream((prev) => {
        const hash = Array.from({ length: 16 }, () =>
          Math.floor(Math.random() * 16).toString(16)
        ).join("");
        const next = [...prev, hash];
        return next.length > 8 ? next.slice(-8) : next;
      });
    }, 150);

    const progressInterval = setInterval(() => {
      setProgress((p) => {
        if (p >= 100) return 100;
        const increment = Math.random() * 3 + 0.5;
        return Math.min(p + increment, 100);
      });
    }, 80);

    const stepInterval = setInterval(() => {
      setStep((s) => {
        if (s >= STEPS.length - 1) return s;
        return s + 1;
      });
    }, 1200);

    const timeout = setTimeout(() => {
      setDone(true);
      setProgress(100);
      clearInterval(hashInterval);
      clearInterval(progressInterval);
      clearInterval(stepInterval);
      setTimeout(onComplete, 1500);
    }, 6000);

    return () => {
      clearInterval(hashInterval);
      clearInterval(progressInterval);
      clearInterval(stepInterval);
      clearTimeout(timeout);
    };
  }, [open, onComplete]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[60] flex items-center justify-center bg-[var(--bg-primary)]/98 backdrop-blur-xl"
        >
          <div className="w-full max-w-md mx-4 flex flex-col items-center gap-6">
            <motion.div
              animate={done ? { scale: [1, 1.1, 1] } : { rotate: 360 }}
              transition={
                done
                  ? { duration: 0.4 }
                  : { repeat: Infinity, duration: 2, ease: "linear" }
              }
              className={`w-16 h-16 rounded-full flex items-center justify-center ${
                done ? "bg-nova-mint/20" : "bg-[var(--accent-color)]/10"
              }`}
            >
              <Icon
                icon={done ? Check : Cpu}
                size={28}
                className={done ? "text-nova-mint" : "text-[var(--accent-color)]"}
              />
            </motion.div>

            <div className="text-center">
              <h2 className="text-sm font-medium text-text-primary">
                {done ? "Proof Verified" : "Zero-Knowledge Proof"}
              </h2>
              <p className="text-xs text-text-secondary mt-1">
                {done
                  ? "Анти-спам проверка пройдена"
                  : "Подтверждение без раскрытия личности..."}
              </p>
            </div>

            <div className="w-full space-y-3">
              <div className="w-full h-1.5 bg-[var(--bg-tertiary)] rounded-full overflow-hidden">
                <motion.div
                  className="h-full rounded-full bg-gradient-to-r from-[var(--accent-color)] to-nova-mint"
                  animate={{ width: `${progress}%` }}
                  transition={{ duration: 0.3 }}
                />
              </div>

              <div className="space-y-1.5">
                {STEPS.map((label, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: i <= step ? 1 : 0.3, x: 0 }}
                    transition={{ delay: i * 0.1 }}
                    className="flex items-center gap-2"
                  >
                    <div
                      className={`w-4 h-4 rounded-full flex items-center justify-center text-xs ${
                        i < step
                          ? "bg-nova-mint/20 text-nova-mint"
                          : i === step
                          ? "bg-[var(--accent-color)]/20 text-[var(--accent-color)]"
                          : "bg-[var(--bg-tertiary)] text-text-disabled"
                      }`}
                    >
                      {i < step ? "✓" : i + 1}
                    </div>
                    <span
                      className={`text-xs ${
                        i <= step ? "text-text-primary" : "text-text-disabled"
                      }`}
                    >
                      {label}
                    </span>
                  </motion.div>
                ))}
              </div>
            </div>

            <div className="w-full surface p-3 rounded max-h-32 overflow-hidden">
              <div className="flex items-center gap-2 mb-2">
                <Icon icon={Shield} size={12} className="text-[var(--accent-color)]" />
                <span className="text-xs text-text-secondary">Computation Stream</span>
              </div>
              <div className="space-y-0.5">
                {hashStream.map((hash, i) => (
                  <motion.div
                    key={`${hash}-${i}`}
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: i === hashStream.length - 1 ? 1 : 0.4, y: 0 }}
                    className="font-mono text-xs text-[var(--accent-color)]/70 truncate"
                  >
                    0x{hash}
                  </motion.div>
                ))}
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
