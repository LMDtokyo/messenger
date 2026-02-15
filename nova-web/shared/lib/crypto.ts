"use client";

import { cryptoBridge } from "../workers/crypto-bridge";

export async function generateSeedPhrase(): Promise<string[]> {
  const phrase = await cryptoBridge.generateMnemonic();
  return phrase.split(" ");
}

export async function validateSeedWords(words: string[]): Promise<boolean> {
  if (words.length !== 24) return false;
  return cryptoBridge.validateMnemonic(words.join(" "));
}

export async function getWordSuggestions(prefix: string, limit = 5): Promise<string[]> {
  if (prefix.length < 2) return [];
  return cryptoBridge.getWordSuggestions(prefix, limit);
}

export function shuffleArray<T>(array: T[]): T[] {
  const shuffled = [...array];
  const randomValues = new Uint32Array(shuffled.length);
  crypto.getRandomValues(randomValues);

  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = randomValues[i] % (i + 1);
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }

  return shuffled;
}

export function secureRandomInt(min: number, max: number): number {
  const range = max - min;
  const array = new Uint32Array(1);
  crypto.getRandomValues(array);
  return min + (array[0] % range);
}

export function zeroFill(buffer: ArrayBuffer): void {
  const view = new Uint8Array(buffer);
  crypto.getRandomValues(view);
  view.fill(0);
}
