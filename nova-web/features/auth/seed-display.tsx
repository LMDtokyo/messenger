"use client";

import { useState, useEffect, useCallback } from "react";
import { SEED_DISPLAY_TIMEOUT_MS } from "@shared/lib/constants";
import { Button } from "@shared/ui/button";
import { Icon } from "@shared/ui/icon";
import { Eye, Clock } from "lucide-react";

interface SeedDisplayProps {
  words: string[];
  onConfirm: () => void;
}

export function SeedDisplay({ words, onConfirm }: SeedDisplayProps) {
  const [revealed, setRevealed] = useState(false);
  const [holding, setHolding] = useState(false);
  const [timeLeft, setTimeLeft] = useState(SEED_DISPLAY_TIMEOUT_MS);
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1000) {
          setExpired(true);
          setRevealed(false);
          clearInterval(interval);
          return 0;
        }
        return prev - 1000;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const formatTime = useCallback((ms: number) => {
    const m = Math.floor(ms / 60000);
    const s = Math.floor((ms % 60000) / 1000);
    return `${m}:${s.toString().padStart(2, "0")}`;
  }, []);

  const isVisible = revealed || holding;

  return (
    <div className="max-w-lg mx-auto">
      <h2 className="text-2xl font-semibold mb-2">Your Recovery Seed Phrase</h2>
      <p className="text-sm text-text-secondary mb-6">
        These 24 words are your identity. Write them down on paper — in order.
      </p>

      <div className="surface p-5 mb-4 select-none relative">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2 text-xs text-text-secondary">
            <Icon icon={Clock} size={12} />
            <span className="font-mono">
              {expired ? "Expired" : formatTime(timeLeft)}
            </span>
          </div>

          <button
            onClick={() => !expired && setRevealed(!revealed)}
            disabled={expired}
            className="text-xs text-[var(--accent-color)] hover:text-[var(--accent-color)]/80 transition-colors
                       disabled:text-text-disabled disabled:cursor-not-allowed"
          >
            {revealed ? "Hide words" : "Reveal all"}
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-1.5">
          {words.map((word, i) => (
            <div key={i} className="flex items-center gap-2 py-1">
              <span className="text-xs text-text-disabled w-6 text-right font-mono">
                {i + 1}.
              </span>
              <span className="font-mono text-base text-text-primary">
                {isVisible ? word : "••••••"}
              </span>
            </div>
          ))}
        </div>

        {!isVisible && !expired && (
          <div className="absolute inset-0 flex items-center justify-center bg-[var(--bg-secondary)]/80 backdrop-blur-sm rounded">
            <button
              onPointerDown={() => setHolding(true)}
              onPointerUp={() => setHolding(false)}
              onPointerLeave={() => setHolding(false)}
              className="flex flex-col items-center gap-2 px-8 py-4 rounded-xl
                bg-[var(--accent-color)]/10 border border-[var(--accent-color)]/20
                hover:bg-[var(--accent-color)]/15 active:scale-95
                transition-all cursor-pointer select-none"
            >
              <Icon icon={Eye} size={24} className="text-[var(--accent-color)]" />
              <span className="text-sm font-medium text-[var(--accent-color)]">
                Зажмите чтобы показать
              </span>
              <span className="text-xs text-text-disabled">
                Отпустите — слова снова скроются
              </span>
            </button>
          </div>
        )}
      </div>

      <Button onClick={onConfirm} disabled={expired} className="w-full">
        I&apos;ve Written It Down — Verify
      </Button>
    </div>
  );
}
