"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { BackupMeta } from "@shared/lib/backup-types";
import { uploadEncryptedBackup, downloadAndRestore } from "@shared/lib/backup";
import { api } from "@shared/lib/api";
import { useAuthStore } from "./auth-store";
import { useChatStore } from "./chat-store";

interface BackupState {
  backupKey: CryptoKey | null;
  lastBackupAt: number | null;
  lastBackupSize: number | null;
  isBackingUp: boolean;
  isRestoring: boolean;
  progressPhase: string | null;
  progressPercent: number;
  pendingRestore: BackupMeta | null;
  error: string | null;

  setBackupKey: (key: CryptoKey) => void;
  createBackup: () => Promise<void>;
  restoreFromBackup: () => Promise<void>;
  checkRemoteBackup: () => Promise<BackupMeta | null>;
  deleteBackup: () => Promise<void>;
  dismissRestore: () => void;
  clearError: () => void;
}

export const useBackupStore = create<BackupState>()(
  persist(
    (set, get) => ({
      backupKey: null,
      lastBackupAt: null,
      lastBackupSize: null,
      isBackingUp: false,
      isRestoring: false,
      progressPhase: null,
      progressPercent: 0,
      pendingRestore: null,
      error: null,

      setBackupKey: (key) => set({ backupKey: key }),

      createBackup: async () => {
        const { backupKey } = get();
        if (!backupKey) {
          set({ error: "Введите seed-фразу для шифрования бэкапа" });
          return;
        }
        set({ isBackingUp: true, error: null, progressPhase: null, progressPercent: 0 });
        try {
          const { sizeBytes } = await uploadEncryptedBackup(backupKey, (phase, percent) => {
            set({ progressPhase: phase, progressPercent: percent });
          });
          set({ lastBackupAt: Date.now(), lastBackupSize: sizeBytes, isBackingUp: false, progressPhase: "done", progressPercent: 100 });
        } catch (err) {
          set({ isBackingUp: false, error: err instanceof Error ? err.message : "Ошибка бэкапа" });
        }
      },

      restoreFromBackup: async () => {
        const { backupKey } = get();
        if (!backupKey) {
          set({ error: "Ключ шифрования отсутствует" });
          return;
        }
        set({ isRestoring: true, error: null, progressPhase: null, progressPercent: 0 });
        try {
          await downloadAndRestore(backupKey, (phase, percent) => {
            set({ progressPhase: phase, progressPercent: percent });
          });
          await useChatStore.getState().loadAllPreviews();
          set({ isRestoring: false, pendingRestore: null, progressPhase: "done", progressPercent: 100 });
        } catch (err) {
          set({ isRestoring: false, error: err instanceof Error ? err.message : "Ошибка восстановления" });
        }
      },

      checkRemoteBackup: async () => {
        const fp = useAuthStore.getState().fingerprint;
        if (!fp) return null;
        try {
          const meta = await api.backup.getLatest(fp);
          return meta;
        } catch {
          return null;
        }
      },

      deleteBackup: async () => {
        const fp = useAuthStore.getState().fingerprint;
        if (!fp) return;
        try {
          await api.backup.deleteBackup(fp);
          set({ lastBackupAt: null, lastBackupSize: null });
        } catch (err) {
          set({ error: err instanceof Error ? err.message : "Ошибка удаления" });
        }
      },

      dismissRestore: () => set({ pendingRestore: null }),

      clearError: () => set({ error: null }),
    }),
    {
      name: "nova-backup",
      partialize: (s) => ({
        lastBackupAt: s.lastBackupAt,
        lastBackupSize: s.lastBackupSize,
      }),
    },
  ),
);
