"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { api, type SettingsDTO } from "@shared/lib/api";
import { useThemeStore } from "./theme-store";

interface PanicConfig {
  hotkey: string;
  cleanMessages: boolean;
  cleanKeys: boolean;
  cleanMedia: boolean;
}

interface SettingsState {
  displayName: string;
  privacyOverlayEnabled: boolean;
  panic: PanicConfig;
  ohttpRelay: string;
  cacheRetentionDays: number;

  statusEmoji: string;
  statusText: string;

  notificationsEnabled: boolean;
  notificationSound: boolean;
  notificationMode: "push" | "sound" | "both";
  notifyDMs: boolean;
  notifyGroups: boolean;
  anonymousPush: boolean;
  hidePreview: boolean;

  autoCleanupEnabled: boolean;
  autoCleanupDays: number;
  autoDestructDays: number;

  setDisplayName: (name: string) => void;
  setPrivacyOverlay: (enabled: boolean) => void;
  setPanic: (config: Partial<PanicConfig>) => void;
  setOhttpRelay: (relay: string) => void;
  setCacheRetention: (days: number) => void;
  setStatusEmoji: (emoji: string) => void;
  setStatusText: (text: string) => void;
  setNotificationsEnabled: (v: boolean) => void;
  setNotificationSound: (v: boolean) => void;
  setNotificationMode: (v: "push" | "sound" | "both") => void;
  setNotifyDMs: (v: boolean) => void;
  setNotifyGroups: (v: boolean) => void;
  setAnonymousPush: (v: boolean) => void;
  setHidePreview: (v: boolean) => void;
  setAutoCleanup: (enabled: boolean) => void;
  setAutoCleanupDays: (days: number) => void;
  setAutoDestructDays: (days: number) => void;

  syncFromServer: () => Promise<void>;
}

let saveTimer: ReturnType<typeof setTimeout> | null = null;

export function debouncedSave() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    const s = useSettingsStore.getState();
    const t = useThemeStore.getState();
    const dto: SettingsDTO = {
      displayName: s.displayName,
      privacyOverlayEnabled: s.privacyOverlayEnabled,
      panicHotkey: s.panic.hotkey,
      panicCleanMessages: s.panic.cleanMessages,
      panicCleanKeys: s.panic.cleanKeys,
      panicCleanMedia: s.panic.cleanMedia,
      ohttpRelay: s.ohttpRelay,
      cacheRetentionDays: s.cacheRetentionDays,
      statusEmoji: s.statusEmoji,
      statusText: s.statusText,
      notificationsEnabled: s.notificationsEnabled,
      notificationSound: s.notificationSound,
      notificationMode: s.notificationMode,
      notifyDMs: s.notifyDMs,
      notifyGroups: s.notifyGroups,
      anonymousPush: s.anonymousPush,
      hidePreview: s.hidePreview,
      autoCleanupEnabled: s.autoCleanupEnabled,
      autoCleanupDays: s.autoCleanupDays,
      autoDestructDays: s.autoDestructDays,
      themeId: t.themeId,
      accentColor: t.accentColor,
      borderRadius: t.borderRadius,
      bubbleStyle: t.bubbleStyle,
      chatBgType: t.chatBackground.type,
      chatBgValue: t.chatBackground.value,
      fractalVariant: t.fractalVariant,
    };
    api.user.saveSettings(dto).catch(() => {});
  }, 300);
}

function setAndSync(partial: Partial<SettingsState>) {
  useSettingsStore.setState(partial);
  debouncedSave();
}

export const useSettingsStore = create<SettingsState>()(
  persist(
    (set) => ({
      displayName: "",
      privacyOverlayEnabled: true,
      panic: {
        hotkey: "Ctrl+Shift+X",
        cleanMessages: true,
        cleanKeys: true,
        cleanMedia: true,
      },
      ohttpRelay: "default",
      cacheRetentionDays: 30,

      statusEmoji: "",
      statusText: "",

      notificationsEnabled: true,
      notificationSound: true,
      notificationMode: "sound" as const,
      notifyDMs: true,
      notifyGroups: true,
      anonymousPush: true,
      hidePreview: false,

      autoCleanupEnabled: false,
      autoCleanupDays: 90,
      autoDestructDays: 0,

      setDisplayName: (name) => setAndSync({ displayName: name }),
      setPrivacyOverlay: (enabled) => setAndSync({ privacyOverlayEnabled: enabled }),
      setPanic: (config) =>
        set((state) => {
          const next = { panic: { ...state.panic, ...config } };
          debouncedSave();
          return next;
        }),
      setOhttpRelay: (relay) => setAndSync({ ohttpRelay: relay }),
      setCacheRetention: (days) => setAndSync({ cacheRetentionDays: days }),
      setStatusEmoji: (emoji) => setAndSync({ statusEmoji: emoji }),
      setStatusText: (text) => setAndSync({ statusText: text }),
      setNotificationsEnabled: (v) => setAndSync({ notificationsEnabled: v }),
      setNotificationSound: (v) => setAndSync({ notificationSound: v }),
      setNotificationMode: (v) => setAndSync({ notificationMode: v }),
      setNotifyDMs: (v) => setAndSync({ notifyDMs: v }),
      setNotifyGroups: (v) => setAndSync({ notifyGroups: v }),
      setAnonymousPush: (v) => setAndSync({ anonymousPush: v }),
      setHidePreview: (v) => setAndSync({ hidePreview: v }),
      setAutoCleanup: (enabled) => setAndSync({ autoCleanupEnabled: enabled }),
      setAutoCleanupDays: (days) => setAndSync({ autoCleanupDays: days }),
      setAutoDestructDays: (days) => setAndSync({ autoDestructDays: days }),

      syncFromServer: async () => {
        const dto = await api.user.loadSettings();
        set({
          displayName: dto.displayName,
          privacyOverlayEnabled: dto.privacyOverlayEnabled,
          panic: {
            hotkey: dto.panicHotkey,
            cleanMessages: dto.panicCleanMessages,
            cleanKeys: dto.panicCleanKeys,
            cleanMedia: dto.panicCleanMedia,
          },
          ohttpRelay: dto.ohttpRelay,
          cacheRetentionDays: dto.cacheRetentionDays,
          statusEmoji: dto.statusEmoji,
          statusText: dto.statusText,
          notificationsEnabled: dto.notificationsEnabled,
          notificationSound: dto.notificationSound,
          notificationMode: (dto.notificationMode as "push" | "sound" | "both") || "push",
          notifyDMs: dto.notifyDMs,
          notifyGroups: dto.notifyGroups,
          anonymousPush: dto.anonymousPush,
          hidePreview: dto.hidePreview,
          autoCleanupEnabled: dto.autoCleanupEnabled,
          autoCleanupDays: dto.autoCleanupDays,
          autoDestructDays: dto.autoDestructDays,
        });
        useThemeStore.setState({
          themeId: dto.themeId || "stealth",
          accentColor: dto.accentColor || "#00F0FF",
          borderRadius: dto.borderRadius ?? 4,
          bubbleStyle: (dto.bubbleStyle as "flat" | "gradient" | "outlined") || "flat",
          chatBackground: {
            type: (dto.chatBgType as "solid" | "gradient" | "image") || "solid",
            value: dto.chatBgValue || "transparent",
          },
          fractalVariant: dto.fractalVariant ?? 0,
        });
      },
    }),
    { name: "nova-settings" }
  )
);
