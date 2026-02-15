"use client";

import { useEffect, type ReactNode } from "react";
import { useThemeStore } from "@shared/stores/theme-store";
import { THEME_PRESETS } from "@shared/config/themes";

export function ThemeProvider({ children }: { children: ReactNode }) {
  const { themeId, accentColor, borderRadius } = useThemeStore();

  useEffect(() => {
    const preset = THEME_PRESETS.find((t) => t.id === themeId) ?? THEME_PRESETS[0];
    const root = document.documentElement;

    Object.entries(preset.vars).forEach(([key, value]) => {
      root.style.setProperty(key, value);
    });

    root.style.setProperty("--accent-color", accentColor);
    root.style.setProperty("--accent-color-10", hexToRgba(accentColor, 0.1));
    root.style.setProperty("--accent-color-20", hexToRgba(accentColor, 0.2));
    root.style.setProperty("--accent-color-30", hexToRgba(accentColor, 0.3));
    root.style.setProperty("--radius-ui", `${borderRadius}px`);
    root.style.setProperty("color-scheme", preset.colorScheme);
  }, [themeId, accentColor, borderRadius]);

  return <>{children}</>;
}

function hexToRgba(hex: string, alpha: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
