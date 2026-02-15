"use client";

import { useState, useEffect, useRef } from "react";
import { generateSeedPhrase } from "@shared/lib/crypto";
import { SeedWarning } from "./seed-warning";
import { SeedDisplay } from "./seed-display";
import { SeedVerify } from "./seed-verify";

type Step = "warning" | "display" | "verify";

interface SeedGeneratorProps {
  onComplete: (words: string[]) => void;
}

export function SeedGenerator({ onComplete }: SeedGeneratorProps) {
  const [step, setStep] = useState<Step>("warning");
  const [words, setWords] = useState<string[]>([]);
  const generatedRef = useRef(false);

  useEffect(() => {
    if (generatedRef.current) return;
    generatedRef.current = true;
    generateSeedPhrase().then(setWords);
  }, []);

  switch (step) {
    case "warning":
      return <SeedWarning onContinue={() => setStep("display")} />;

    case "display":
      return (
        <SeedDisplay
          words={words}
          onConfirm={() => setStep("verify")}
        />
      );

    case "verify":
      return (
        <SeedVerify
          words={words}
          onVerified={() => onComplete(words)}
        />
      );
  }
}
