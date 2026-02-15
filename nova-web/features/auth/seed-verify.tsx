"use client";

import { useState, useCallback, useMemo } from "react";
import { secureRandomInt } from "@shared/lib/crypto";
import { VirtualKeyboard } from "@features/seed-input/virtual-keyboard";
import { Button } from "@shared/ui/button";
import { Icon } from "@shared/ui/icon";
import { CheckCircle2, XCircle } from "lucide-react";

interface SeedVerifyProps {
  words: string[];
  onVerified: () => void;
}

const VERIFY_COUNT = 4;

export function SeedVerify({ words, onVerified }: SeedVerifyProps) {
  const challenges = useMemo(() => pickRandomIndices(words.length, VERIFY_COUNT), [words.length]);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [error, setError] = useState(false);

  const currentChallenge = challenges[currentIdx];
  const isComplete = currentIdx >= challenges.length;

  const handleWordComplete = useCallback(
    (word: string) => {
      if (isComplete) return;

      const correct = words[currentChallenge] === word;
      setAnswers((prev) => ({ ...prev, [currentChallenge]: word }));

      if (!correct) {
        setError(true);
        return;
      }

      setError(false);
      if (currentIdx + 1 >= challenges.length) {
        setCurrentIdx(challenges.length);
      } else {
        setCurrentIdx((prev) => prev + 1);
      }
    },
    [currentChallenge, currentIdx, challenges, words, isComplete]
  );

  const handleRetry = useCallback(() => {
    setError(false);
    setAnswers((prev) => {
      const next = { ...prev };
      delete next[currentChallenge];
      return next;
    });
  }, [currentChallenge]);

  return (
    <div className="max-w-lg mx-auto">
      <h2 className="text-2xl font-semibold mb-2">Verify Your Seed Phrase</h2>
      <p className="text-sm text-text-secondary mb-6">
        Enter the requested words to confirm you&apos;ve saved them.
      </p>

      <div className="flex gap-2 mb-6">
        {challenges.map((wordIdx, i) => {
          const answered = answers[wordIdx] !== undefined;
          const isCurrent = i === currentIdx && !isComplete;
          const correct = answers[wordIdx] === words[wordIdx];

          return (
            <div
              key={wordIdx}
              className={`flex-1 surface p-3 text-center transition-colors ${
                isCurrent ? "border-[var(--accent-color)]" : ""
              }`}
            >
              <div className="text-xs text-text-disabled mb-1">Word #{wordIdx + 1}</div>
              {answered ? (
                <div className="flex items-center justify-center gap-1">
                  <Icon
                    icon={correct ? CheckCircle2 : XCircle}
                    size={14}
                    className={correct ? "text-nova-mint" : "text-nova-red"}
                  />
                  <span className={`text-sm font-mono ${correct ? "text-nova-mint" : "text-nova-red"}`}>
                    {correct ? "correct" : "wrong"}
                  </span>
                </div>
              ) : (
                <div className="text-sm text-text-disabled">—</div>
              )}
            </div>
          );
        })}
      </div>

      {!isComplete && !error && (
        <>
          <p className="text-sm text-text-secondary mb-3 text-center">
            Enter word <span className="text-[var(--accent-color)] font-mono">#{currentChallenge + 1}</span>
          </p>
          <VirtualKeyboard onWordComplete={handleWordComplete} />
        </>
      )}

      {error && (
        <div className="text-center">
          <p className="text-nova-red text-sm mb-4">
            That&apos;s not the correct word. Please check your written seed phrase.
          </p>
          <Button onClick={handleRetry} variant="secondary">
            Try Again
          </Button>
        </div>
      )}

      {isComplete && (
        <div className="text-center">
          <div className="flex items-center justify-center gap-2 mb-4 text-nova-mint">
            <Icon icon={CheckCircle2} size={20} />
            <span className="font-medium">Seed phrase verified</span>
          </div>
          <Button onClick={onVerified} className="w-full">
            Enter Koto
          </Button>
        </div>
      )}
    </div>
  );
}

function pickRandomIndices(total: number, count: number): number[] {
  const indices = new Set<number>();
  while (indices.size < count) {
    indices.add(secureRandomInt(0, total));
  }
  return Array.from(indices).sort((a, b) => a - b);
}
