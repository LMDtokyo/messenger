"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { ZkpReputation } from "@entities/user/types";

const INITIAL_CREDITS = 100;
const MAX_CREDITS = 10_000;
const MAX_CREDIT_INCREMENT = 10;
const TRUSTED_THRESHOLD = 500;
const VETERAN_THRESHOLD = 2000;

function computeLevel(credits: number): ZkpReputation["level"] {
  if (credits >= VETERAN_THRESHOLD) return "veteran";
  if (credits >= TRUSTED_THRESHOLD) return "trusted";
  return "newcomer";
}

function clampCredits(value: number): number {
  return Math.max(0, Math.min(MAX_CREDITS, Math.floor(value)));
}

interface ReputationState extends ZkpReputation {
  initialize: () => void;
  addCredits: (amount: number) => void;
  spendCredit: () => boolean;
  incrementProofs: () => void;
}

export const useReputationStore = create<ReputationState>()(
  persist(
    (set, get) => ({
      credits: 0,
      level: "newcomer" as const,
      proofsGenerated: 0,

      initialize: () => {
        if (get().credits > 0) return;
        set({ credits: INITIAL_CREDITS, level: "newcomer", proofsGenerated: 0 });
      },

      addCredits: (amount) => {
        if (amount <= 0 || amount > MAX_CREDIT_INCREMENT) return;
        const next = clampCredits(get().credits + amount);
        set({ credits: next, level: computeLevel(next) });
      },

      spendCredit: () => {
        const { credits } = get();
        if (credits <= 0) return false;
        const next = credits - 1;
        set({ credits: next, level: computeLevel(next) });
        return true;
      },

      incrementProofs: () => {
        const proofs = get().proofsGenerated + 1;
        const nextCredits = clampCredits(get().credits + 1);
        set({
          proofsGenerated: proofs,
          credits: nextCredits,
          level: computeLevel(nextCredits),
        });
      },
    }),
    { name: "nova-reputation" }
  )
);
