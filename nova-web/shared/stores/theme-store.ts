"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { BubbleStyle, ChatBackground } from "@shared/config/themes";
import { debouncedSave } from "./settings-store";

interface ThemeState {
  themeId: string;
  accentColor: string;
  borderRadius: number;
  bubbleStyle: BubbleStyle;
  chatBackground: ChatBackground;
  customAvatarUrl: string | null;
  fractalVariant: number;
  avatarChecked: boolean;

  setTheme: (id: string) => void;
  setAccent: (color: string) => void;
  setBorderRadius: (px: number) => void;
  setBubbleStyle: (style: BubbleStyle) => void;
  setChatBackground: (bg: ChatBackground) => void;
  setCustomAvatar: (url: string | null) => void;
  setFractalVariant: (v: number) => void;
  markAvatarChecked: () => void;
}

export const useThemeStore = create<ThemeState>()(
  persist(
    (set) => ({
      themeId: "organic-dark",
      accentColor: "#9B8BB4",
      borderRadius: 20,
      bubbleStyle: "flat",
      chatBackground: { type: "solid", value: "transparent" },
      customAvatarUrl: null,
      fractalVariant: 0,
      avatarChecked: false,

      setTheme: (id) => { set({ themeId: id }); debouncedSave(); },
      setAccent: (color) => { set({ accentColor: color }); debouncedSave(); },
      setBorderRadius: (px) => { set({ borderRadius: px }); debouncedSave(); },
      setBubbleStyle: (style) => { set({ bubbleStyle: style }); debouncedSave(); },
      setChatBackground: (bg) => { set({ chatBackground: bg }); debouncedSave(); },
      setCustomAvatar: (url) => set({ customAvatarUrl: url }),
      setFractalVariant: (v) => { set({ fractalVariant: v }); debouncedSave(); },
      markAvatarChecked: () => set({ avatarChecked: true }),
    }),
    {
      name: "nova-theme",
      version: 2,
      migrate: (persisted: unknown, version: number) => {
        const state = persisted as Record<string, unknown>;
        if (version < 2) {
          return {
            ...state,
            themeId: "organic-dark",
            accentColor: "#9B8BB4",
            borderRadius: 20,
            bubbleStyle: "flat",
          };
        }
        return state;
      },
      partialize: (state) => ({
        themeId: state.themeId,
        accentColor: state.accentColor,
        borderRadius: state.borderRadius,
        bubbleStyle: state.bubbleStyle,
        chatBackground: state.chatBackground,
        fractalVariant: state.fractalVariant,
        avatarChecked: state.avatarChecked,
      }),
    }
  )
);
