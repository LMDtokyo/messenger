export interface ThemePreset {
  id: string;
  name: string;
  label: string;
  colorScheme: "dark" | "light";
  vars: Record<string, string>;
}

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: "stealth",
    name: "Dark Stealth",
    label: "Stealth",
    colorScheme: "dark",
    vars: {
      "--bg-primary": "#050505",
      "--bg-secondary": "#121212",
      "--bg-tertiary": "#1A1A1A",
      "--bg-elevated": "#2A2A2A",
      "--text-primary": "#D1D5DB",
      "--text-secondary": "#94A3B8",
      "--text-disabled": "#475569",
      "--border-primary": "#2A2A2A",
      "--selection-bg": "rgba(92, 124, 250, 0.15)",
      "--scrollbar-thumb": "#2a2a2a",
      "--scrollbar-hover": "#3a3a3a",
      "--bubble-own": "#0A1628",
      "--bubble-other": "#121212",
      "--shadow-sm": "0 1px 2px rgba(0, 0, 0, 0.2)",
      "--shadow-md": "0 2px 8px rgba(0, 0, 0, 0.25)",
      "--shadow-lg": "0 4px 16px rgba(0, 0, 0, 0.3)",
    },
  },
  {
    id: "slate",
    name: "Gray Slate",
    label: "Slate",
    colorScheme: "dark",
    vars: {
      "--bg-primary": "#0F1114",
      "--bg-secondary": "#1A1D23",
      "--bg-tertiary": "#242830",
      "--bg-elevated": "#2E333D",
      "--text-primary": "#D4D8DE",
      "--text-secondary": "#9BA3B0",
      "--text-disabled": "#5A6270",
      "--border-primary": "#2E333D",
      "--selection-bg": "rgba(92, 124, 250, 0.12)",
      "--scrollbar-thumb": "#2E333D",
      "--scrollbar-hover": "#3D4350",
      "--bubble-own": "#0D1B30",
      "--bubble-other": "#1A1D23",
      "--shadow-sm": "0 1px 2px rgba(0, 0, 0, 0.18)",
      "--shadow-md": "0 2px 8px rgba(0, 0, 0, 0.22)",
      "--shadow-lg": "0 4px 16px rgba(0, 0, 0, 0.28)",
    },
  },
  {
    id: "light",
    name: "Light Contrast",
    label: "Light",
    colorScheme: "light",
    vars: {
      "--bg-primary": "#FFFFFF",
      "--bg-secondary": "#F5F5F5",
      "--bg-tertiary": "#EBEBEB",
      "--bg-elevated": "#E0E0E0",
      "--text-primary": "#374151",
      "--text-secondary": "#475569",
      "--text-disabled": "#94A3B8",
      "--border-primary": "#E2E8F0",
      "--selection-bg": "rgba(92, 124, 250, 0.15)",
      "--scrollbar-thumb": "#CBD5E1",
      "--scrollbar-hover": "#94A3B8",
      "--bubble-own": "#E0F7FA",
      "--bubble-other": "#F0F0F0",
      "--shadow-sm": "0 1px 2px rgba(0, 0, 0, 0.06)",
      "--shadow-md": "0 2px 8px rgba(0, 0, 0, 0.08)",
      "--shadow-lg": "0 4px 16px rgba(0, 0, 0, 0.1)",
    },
  },
  {
    id: "organic-dark",
    name: "Organic Soft",
    label: "Organic",
    colorScheme: "dark",
    vars: {
      "--bg-primary": "#1A1822",
      "--bg-secondary": "#242131",
      "--bg-tertiary": "#2D2840",
      "--bg-elevated": "#362F4A",
      "--text-primary": "#E0DCE8",
      "--text-secondary": "#9B93A8",
      "--text-disabled": "#6B6380",
      "--border-primary": "rgba(255, 255, 255, 0.05)",
      "--selection-bg": "rgba(155, 139, 180, 0.2)",
      "--scrollbar-thumb": "#2D2840",
      "--scrollbar-hover": "#362F4A",
      "--bubble-own": "rgba(155, 139, 180, 0.2)",
      "--bubble-other": "#242131",
      "--shadow-sm": "0 2px 8px rgba(26, 24, 34, 0.3)",
      "--shadow-md": "0 4px 16px rgba(26, 24, 34, 0.4)",
      "--shadow-lg": "0 8px 32px rgba(26, 24, 34, 0.5)",
    },
  },
  {
    id: "organic-light",
    name: "Organic Light",
    label: "Organic Light",
    colorScheme: "light",
    vars: {
      "--bg-primary": "#FAF7F5",
      "--bg-secondary": "#F0EBF4",
      "--bg-tertiary": "#E8E1EE",
      "--bg-elevated": "#DDD5E5",
      "--text-primary": "#2D2B3A",
      "--text-secondary": "#7B7490",
      "--text-disabled": "#A89CB8",
      "--border-primary": "rgba(0, 0, 0, 0.04)",
      "--selection-bg": "rgba(184, 169, 201, 0.2)",
      "--scrollbar-thumb": "#DDD5E5",
      "--scrollbar-hover": "#D0C6DC",
      "--bubble-own": "#E8E1EE",
      "--bubble-other": "#F0EBF4",
      "--shadow-sm": "0 2px 8px rgba(45, 43, 58, 0.05)",
      "--shadow-md": "0 4px 16px rgba(45, 43, 58, 0.08)",
      "--shadow-lg": "0 8px 32px rgba(45, 43, 58, 0.12)",
    },
  },
];

export interface AccentPreset {
  id: string;
  name: string;
  color: string;
}

export const ACCENT_PRESETS: AccentPreset[] = [
  { id: "lavender", name: "Lavender", color: "#9B8BB4" },
  { id: "mint", name: "Mint", color: "#5BA88F" },
  { id: "rose-soft", name: "Rose", color: "#C4898F" },
  { id: "indigo", name: "Indigo", color: "#5C7CFA" },
  { id: "violet", name: "Violet", color: "#8B5CF6" },
  { id: "emerald", name: "Emerald", color: "#10B981" },
  { id: "amber", name: "Amber", color: "#F59E0B" },
  { id: "rose", name: "Coral", color: "#F43F5E" },
  { id: "blue", name: "Blue", color: "#3B82F6" },
];

export type BubbleStyle = "flat" | "gradient" | "outlined";

export interface ChatBackground {
  type: "solid" | "gradient" | "image";
  value: string;
}

export const BG_PRESETS: ChatBackground[] = [
  { type: "solid", value: "transparent" },
  { type: "solid", value: "#1A1822" },
  { type: "solid", value: "#0A0A0A" },
  { type: "solid", value: "#0A1628" },
  { type: "gradient", value: "linear-gradient(180deg, #1A1822 0%, #242131 100%)" },
  { type: "gradient", value: "linear-gradient(135deg, #1A1822 0%, #2D2840 100%)" },
  { type: "gradient", value: "linear-gradient(180deg, #050505 0%, #0A1628 100%)" },
  { type: "gradient", value: "linear-gradient(135deg, #0F0F1A 0%, #1A0A28 100%)" },
];
