"use client";

import { deriveStorageKey } from "./storage-crypto";

let _key: CryptoKey | null = null;
let _resolve: (() => void) | null = null;
const _waitPromise = new Promise<void>((r) => { _resolve = r; });

export async function initStorageKey(publicKey: Uint8Array): Promise<void> {
  _key = await deriveStorageKey(publicKey);
  _resolve?.();
}

export function getStorageKey(): CryptoKey {
  if (!_key) throw new Error("Storage key not initialized");
  return _key;
}

export function hasStorageKey(): boolean {
  return _key !== null;
}

export async function waitForStorageKey(): Promise<boolean> {
  if (_key) return true;
  await Promise.race([_waitPromise, new Promise<void>((r) => setTimeout(r, 5000))]);
  return _key !== null;
}

export function clearStorageKey(): void {
  _key = null;
}
