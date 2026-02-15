import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./features/**/*.{ts,tsx}",
    "./entities/**/*.{ts,tsx}",
    "./shared/**/*.{ts,tsx}",
    "./content/**/*.mdx",
  ],
  theme: {
    extend: {
      colors: {
        nova: {
          black: "var(--bg-primary)",
          obsidian: "var(--bg-secondary)",
          graphite: "var(--bg-tertiary)",
          smoke: "var(--bg-elevated)",
          cyan: "var(--accent-color)",
          lavender: "#9B8BB4",
          mint: "#5BA88F",
          rose: "#C4898F",
          violet: "#8B5CF6",
          emerald: "#10B981",
          amber: "#F59E0B",
          red: "#EF4444",
          indigo: "#5C7CFA",
        },
        text: {
          primary: "var(--text-primary)",
          secondary: "var(--text-secondary)",
          disabled: "var(--text-disabled)",
        },
      },
      fontFamily: {
        sans: ["'SF Pro Rounded'", "var(--font-inter)", "-apple-system", "system-ui", "sans-serif"],
        mono: [
          "var(--font-jetbrains)",
          "ui-monospace",
          "Consolas",
          "monospace",
        ],
      },
      fontSize: {
        xs: ["11px", { lineHeight: "16px", letterSpacing: "0.02em" }],
        sm: ["13px", { lineHeight: "20px", letterSpacing: "0.01em" }],
        base: ["15px", { lineHeight: "24px", letterSpacing: "0" }],
        lg: ["17px", { lineHeight: "28px", letterSpacing: "-0.01em" }],
        xl: ["20px", { lineHeight: "28px", letterSpacing: "-0.02em" }],
        "2xl": ["24px", { lineHeight: "32px", letterSpacing: "-0.03em" }],
        "3xl": ["30px", { lineHeight: "36px", letterSpacing: "-0.04em" }],
      },
      borderRadius: {
        sm: "4px",
        DEFAULT: "6px",
        md: "8px",
        lg: "8px",
        xl: "12px",
      },
      spacing: {
        sidebar: "320px",
        "sidebar-collapsed": "72px",
        detail: "320px",
      },
      maxWidth: {
        message: "520px",
      },
      keyframes: {
        shimmer: {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
      },
      animation: {
        shimmer: "shimmer 1.5s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
