"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { api, ApiError, getServerTimeDelta } from "@shared/lib/api";
import { uuid } from "@shared/lib/uuid";
import { cryptoBridge } from "@shared/workers/crypto-bridge";
import { clearAllData } from "@shared/lib/db";
import { novaWs } from "@shared/lib/ws";
import { initStorageKey, clearStorageKey } from "@shared/lib/storage-key-provider";

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

function base64ToUint8(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function uint8ToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

function hexToUint8(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  return bytes;
}

function detectDeviceName(): string {
  const ua = navigator.userAgent;
  if (ua.includes("Windows")) return "Koto Web (Windows)";
  if (ua.includes("Mac")) return "Koto Web (macOS)";
  return "Koto Web (Linux)";
}

async function clearSessionCookie() {
  try {
    await fetch(
      `${process.env.NEXT_PUBLIC_API_URL ?? ""}/v1/auth/session-cookie`,
      { method: "DELETE", credentials: "include" },
    );
  } catch {
    // HttpOnly cookies cannot be cleared via JS — server endpoint is the only way.
    // If API is unreachable, cookies will expire naturally (24h session, 30d refresh).
  }
}

function safeErrorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.userMessage;
  return "Ошибка синхронизации";
}

let refreshPromise: Promise<boolean> | null = null;

interface AuthState {
  fingerprint: string | null;
  publicKey: string | null;
  accessToken: string | null;
  refreshToken: string | null;
  expiresAt: number | null;
  serverTimeDelta: number;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;

  register: (seedBytes: Uint8Array) => Promise<void>;
  login: (seedBytes: Uint8Array) => Promise<void>;
  logout: () => Promise<void>;
  performSecureLogout: () => Promise<void>;
  refreshSession: () => Promise<boolean>;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      fingerprint: null,
      publicKey: null,
      accessToken: null,
      refreshToken: null,
      expiresAt: null,
      serverTimeDelta: 0,
      isAuthenticated: false,
      isLoading: false,
      error: null,

      register: async (seedBytes) => {
        set({ isLoading: true, error: null });
        try {
          const { publicKey, fingerprint } = await cryptoBridge.deriveKeysSecure(seedBytes);
          const pubKeyB64 = uint8ToBase64(publicKey);
          const powNonce = crypto.getRandomValues(new Uint8Array(32));
          const powCounter = await cryptoBridge.computePoW(powNonce, 20);
          const signature = await cryptoBridge.sign(publicKey);
          const deviceId = uuid();

          const res = await api.auth.register({
            keyBundle: {
              identityKey: pubKeyB64,
              signedPreKey: { key: pubKeyB64, signature: uint8ToBase64(signature), keyId: 1 },
              oneTimePreKeys: [],
            },
            proofOfWork: { algorithm: "sha256", nonce: uint8ToBase64(powNonce), counter: powCounter, difficulty: 20 },
            device: { deviceId, deviceName: detectDeviceName() },
          });

          await clearAllData();
          await initStorageKey(publicKey);
          set({
            fingerprint, publicKey: uint8ToHex(publicKey),
            accessToken: res.tokens.accessToken, refreshToken: res.tokens.refreshToken,
            expiresAt: res.tokens.expiresAt * 1000,
            serverTimeDelta: getServerTimeDelta(),
            isAuthenticated: true, isLoading: false,
          });

        } catch (err) {
          set({ isLoading: false, error: safeErrorMessage(err) });
          throw err;
        }
      },

      login: async (seedBytes) => {
        set({ isLoading: true, error: null });
        try {
          const { publicKey, fingerprint } = await cryptoBridge.deriveKeysSecure(seedBytes);
          const pubKeyB64 = uint8ToBase64(publicKey);
          const challenge = await api.auth.getChallenge(pubKeyB64);
          const nonceBytes = base64ToUint8(challenge.nonce);
          const signature = await cryptoBridge.sign(nonceBytes);
          const deviceId = uuid();

          const res = await api.auth.verifySignature(
            pubKeyB64, challenge.nonce, uint8ToBase64(signature),
            { deviceId, deviceName: detectDeviceName() }
          );

          const prevFp = get().fingerprint;
          if (prevFp && prevFp !== fingerprint) {
            await clearAllData();
          }
          await initStorageKey(publicKey);
          set({
            fingerprint, publicKey: uint8ToHex(publicKey),
            accessToken: res.tokens.accessToken, refreshToken: res.tokens.refreshToken,
            expiresAt: res.tokens.expiresAt * 1000,
            serverTimeDelta: getServerTimeDelta(),
            isAuthenticated: true, isLoading: false,
          });

        } catch (err) {
          set({ isLoading: false, error: safeErrorMessage(err) });
          throw err;
        }
      },

      logout: async () => {
        novaWs.disconnect();
        await cryptoBridge.clearKeys();
        clearStorageKey();
        clearSessionCookie();
        set({
          fingerprint: null, publicKey: null,
          accessToken: null, refreshToken: null, expiresAt: null,
          serverTimeDelta: 0, isAuthenticated: false, error: null,
        });
      },

      performSecureLogout: async () => {
        novaWs.disconnect();
        await cryptoBridge.clearKeys();
        clearStorageKey();
        clearSessionCookie();
        localStorage.removeItem("nova-auth");
        localStorage.removeItem("nova-settings");
        sessionStorage.clear();
        await clearAllData();
        window.location.replace("/");
      },

      refreshSession: async () => {
        if (refreshPromise) return refreshPromise;

        const doRefresh = async (): Promise<boolean> => {
          const { refreshToken: rt, serverTimeDelta } = get();

          const MAX_TIME_DELTA_MS = 5 * 60 * 1000;
          if (Math.abs(serverTimeDelta) > MAX_TIME_DELTA_MS) {
            await get().logout();
            return false;
          }

          try {
            const tokens = await api.auth.refresh(rt ?? undefined);
            set({
              accessToken: tokens.accessToken,
              refreshToken: tokens.refreshToken,
              expiresAt: tokens.expiresAt * 1000,
              serverTimeDelta: getServerTimeDelta(),
            });

            return true;
          } catch (err) {
            if (err instanceof ApiError && (err.status === 401 || err.status === 404)) {
              await get().logout();
            }
            return false;
          }
        };

        refreshPromise = doRefresh().finally(() => { refreshPromise = null; });
        return refreshPromise;
      },
    }),
    {
      name: "nova-auth",
      partialize: (s) => ({
        fingerprint: s.fingerprint, publicKey: s.publicKey,
        expiresAt: s.expiresAt, isAuthenticated: s.isAuthenticated,
        serverTimeDelta: s.serverTimeDelta,
      }),
    }
  )
);
