import type { Theme } from "../mock-data";

export interface ThemeConfig {
  bg: string;
  surface: string;
  surfaceHover: string;
  text: string;
  secondary: string;
  muted: string;
  accent: string;
  accent2: string;
  border: string;
  radius: number;
  shadow: string;
  shadowHover: string;
  blur: string;
}

export const LIQUID_GLASS: Record<Theme, ThemeConfig> = {
  dark: {
    bg: "#080E12",
    surface: "rgba(168,240,224,0.03)",
    surfaceHover: "rgba(168,240,224,0.06)",
    text: "#E8F4F0",
    secondary: "#7BA89A",
    muted: "#4A7568",
    accent: "#A8F0E0",
    accent2: "#E8DFF5",
    border: "rgba(168,240,224,0.1)",
    radius: 20,
    shadow: "0 8px 40px rgba(168,240,224,0.04)",
    shadowHover: "0 12px 48px rgba(168,240,224,0.08)",
    blur: "blur(40px) saturate(180%)",
  },
  light: {
    bg: "#F2FCF9",
    surface: "rgba(168,240,224,0.08)",
    surfaceHover: "rgba(168,240,224,0.14)",
    text: "#0A2E24",
    secondary: "#5C8A7C",
    muted: "#8AAFA4",
    accent: "#2EC49A",
    accent2: "#B4A0D8",
    border: "rgba(168,240,224,0.2)",
    radius: 20,
    shadow: "0 8px 40px rgba(46,196,154,0.06)",
    shadowHover: "0 12px 48px rgba(46,196,154,0.1)",
    blur: "blur(40px) saturate(180%)",
  },
};

export const NEO_ETHEREAL: Record<Theme, ThemeConfig> = {
  dark: {
    bg: "#141218",
    surface: "#1C1920",
    surfaceHover: "#242030",
    text: "#F0EBF2",
    secondary: "#A89EB0",
    muted: "#6E6478",
    accent: "#F0C4A8",
    accent2: "#C4B0E0",
    border: "transparent",
    radius: 24,
    shadow: "0 4px 60px rgba(240,196,168,0.06), 0 2px 20px rgba(196,176,224,0.04)",
    shadowHover: "0 8px 80px rgba(240,196,168,0.1), 0 4px 30px rgba(196,176,224,0.08)",
    blur: "none",
  },
  light: {
    bg: "#FDFBFA",
    surface: "#F8F5F2",
    surfaceHover: "#F2EDE8",
    text: "#2A2030",
    secondary: "#9A8EA0",
    muted: "#C0B8C8",
    accent: "#E8A080",
    accent2: "#B8A0D0",
    border: "transparent",
    radius: 24,
    shadow: "0 4px 60px rgba(232,160,128,0.06), 0 2px 20px rgba(184,160,208,0.05)",
    shadowHover: "0 8px 80px rgba(232,160,128,0.1), 0 4px 30px rgba(184,160,208,0.08)",
    blur: "none",
  },
};

export const HAPTIC_SPRING = { type: "spring" as const, stiffness: 600, damping: 25 };
export const SOFT_SPRING = { type: "spring" as const, stiffness: 200, damping: 25 };
export const FLOAT_BEZIER: [number, number, number, number] = [0.32, 0.72, 0, 1];
export const STAGGER_DELAY = 0.02;
