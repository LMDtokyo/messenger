"use client";

import { useState, useCallback } from "react";
import { validateSeedWords } from "@shared/lib/crypto";
import { sanitizeText } from "@shared/lib/sanitize";
import { SEED_PHRASE_LENGTH } from "@shared/lib/constants";
import { VirtualKeyboard } from "./virtual-keyboard";
import { Button } from "@shared/ui/button";
import { Icon } from "@shared/ui/icon";
import { Lock, X, CheckCircle2 } from "lucide-react";
import { clsx } from "clsx";

interface SeedRestoreProps {
  onRestore: (words: string[]) => void;
}

export function SeedRestore({ onRestore }: SeedRestoreProps) {
  const [words, setWords] = useState<string[]>(Array(SEED_PHRASE_LENGTH).fill(""));
  const [activeSlot, setActiveSlot] = useState(0);
  const [error, setError] = useState("");

  const filledCount = words.filter(Boolean).length;

  const handleWordComplete = useCallback(
    (word: string) => {
      const clean = sanitizeText(word).toLowerCase().trim();
      if (!clean) return;
      setWords((prev) => {
        const next = [...prev];
        next[activeSlot] = clean;
        return next;
      });
      setError("");

      const nextEmpty = words.findIndex((w, i) => i > activeSlot && !w);
      if (nextEmpty !== -1) {
        setActiveSlot(nextEmpty);
      } else {
        const firstEmpty = words.findIndex((w) => !w);
        if (firstEmpty !== -1 && firstEmpty !== activeSlot) {
          setActiveSlot(firstEmpty);
        }
      }
    },
    [activeSlot, words]
  );

  const clearSlot = useCallback((index: number) => {
    setWords((prev) => {
      const next = [...prev];
      next[index] = "";
      return next;
    });
    setActiveSlot(index);
    setError("");
  }, []);

  const handleRestore = useCallback(async () => {
    const filled = words.filter(Boolean);
    if (!(await validateSeedWords(filled))) {
      setError("Invalid seed phrase. Check the words and their order.");
      return;
    }
    onRestore(filled);
  }, [words, onRestore]);

  return (
    <div className="max-w-xl mx-auto">
      <h2 className="text-2xl font-semibold mb-2">Enter Your Seed Phrase</h2>
      <p className="text-sm text-text-secondary mb-6">
        Tap a slot, then type the word using the secure keyboard below.
      </p>

      <div className="surface p-4 mb-4">
        <div className="flex items-center gap-2 mb-4">
          <Icon icon={Lock} size={14} className="text-nova-mint" />
          <span className="text-xs text-nova-mint">Secure Input Mode</span>
          <span className="text-xs text-text-disabled ml-auto">
            {filledCount}/{SEED_PHRASE_LENGTH}
          </span>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
          {words.map((word, i) => (
            <button
              key={i}
              onClick={() => setActiveSlot(i)}
              className={clsx(
                "relative flex items-center gap-1.5 px-2.5 py-2 rounded text-left transition-all duration-100",
                i === activeSlot
                  ? "bg-[var(--accent-color)]/10 border border-[var(--accent-color)]"
                  : word
                    ? "bg-[var(--bg-tertiary)] border border-nova-smoke/50"
                    : "bg-[var(--bg-tertiary)]/50 border border-nova-smoke/30"
              )}
            >
              <span className="text-[10px] text-text-disabled font-mono w-4 shrink-0">
                {i + 1}
              </span>
              {word ? (
                <>
                  <span className="text-xs font-mono text-text-primary truncate">
                    {"●".repeat(word.length)}
                  </span>
                  <button
                    onClick={(e) => { e.stopPropagation(); clearSlot(i); }}
                    className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-nova-smoke
                               flex items-center justify-center hover:bg-nova-red transition-colors"
                  >
                    <X size={8} className="text-text-secondary" />
                  </button>
                </>
              ) : (
                <span className="text-xs text-text-disabled">—</span>
              )}
            </button>
          ))}
        </div>
      </div>

      {error && <p className="text-nova-red text-xs mb-3">{error}</p>}

      <div className="mb-4">
        <p className="text-xs text-text-secondary mb-2 text-center">
          Entering word <span className="text-[var(--accent-color)] font-mono">#{activeSlot + 1}</span>
        </p>
        <VirtualKeyboard
          onWordComplete={handleWordComplete}
          disabled={filledCount >= SEED_PHRASE_LENGTH}
        />
      </div>

      <Button
        onClick={handleRestore}
        disabled={filledCount !== SEED_PHRASE_LENGTH}
        className="w-full"
      >
        {filledCount === SEED_PHRASE_LENGTH ? (
          <span className="flex items-center justify-center gap-2">
            <Icon icon={CheckCircle2} size={16} />
            Restore Identity
          </span>
        ) : (
          `Enter ${SEED_PHRASE_LENGTH - filledCount} more words`
        )}
      </Button>
    </div>
  );
}
