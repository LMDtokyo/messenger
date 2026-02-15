"use client";

import { create } from "zustand";
import { api } from "@shared/lib/api";
import type { PresenceStatus } from "@entities/user/types";
import { PRESENCE_HEARTBEAT_INTERVAL_MS } from "@shared/lib/constants";

type FingerprintGetter = () => string[];

interface PresenceState {
  statuses: Map<string, PresenceStatus>;
  pollTimer: ReturnType<typeof setInterval> | null;

  fetchStatus: (fingerprint: string) => Promise<void>;
  fetchBulkStatus: (fingerprints: string[]) => Promise<void>;
  startPolling: (getFp: FingerprintGetter) => void;
  stopPolling: () => void;
  getStatus: (fingerprint: string) => PresenceStatus | undefined;
}

export const usePresenceStore = create<PresenceState>()((set, get) => ({
  statuses: new Map(),
  pollTimer: null,

  fetchStatus: async (fingerprint) => {
    try {
      const res = await api.presence.getStatus(fingerprint);
      set((state) => {
        const next = new Map(state.statuses);
        next.set(fingerprint, { fingerprint, online: res.online, lastSeen: res.lastSeen });
        return { statuses: next };
      });
    } catch {
      /* presence is best-effort */
    }
  },

  fetchBulkStatus: async (fingerprints) => {
    if (fingerprints.length === 0) return;
    try {
      const res = await api.presence.getBulkStatus(fingerprints);
      set((state) => {
        let changed = false;
        const next = new Map(state.statuses);
        for (const p of res.presences) {
          const prev = next.get(p.userId);
          if (prev && prev.online === p.online && prev.lastSeen === p.lastSeen) continue;
          next.set(p.userId, { fingerprint: p.userId, online: p.online, lastSeen: p.lastSeen });
          changed = true;
        }
        return changed ? { statuses: next } : state;
      });
    } catch {
      /* presence is best-effort */
    }
  },

  startPolling: (getFp) => {
    get().stopPolling();
    get().fetchBulkStatus(getFp());
    const timer = setInterval(() => {
      get().fetchBulkStatus(getFp());
    }, PRESENCE_HEARTBEAT_INTERVAL_MS);
    set({ pollTimer: timer });
  },

  stopPolling: () => {
    const { pollTimer } = get();
    if (pollTimer) {
      clearInterval(pollTimer);
      set({ pollTimer: null });
    }
  },

  getStatus: (fingerprint) => get().statuses.get(fingerprint),
}));
