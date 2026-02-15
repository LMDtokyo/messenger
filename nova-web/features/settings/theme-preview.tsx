"use client";

import { memo } from "react";
import { useThemeStore } from "@shared/stores/theme-store";
import { THEME_PRESETS } from "@shared/config/themes";
import { Lock, CheckCheck, Check } from "lucide-react";

export const ThemePreview = memo(function ThemePreview() {
  const { themeId, accentColor, borderRadius, bubbleStyle, chatBackground } =
    useThemeStore();
  const p = THEME_PRESETS.find((t) => t.id === themeId) ?? THEME_PRESETS[0];
  const v = p.vars;

  const bgStyle = resolveBackground(chatBackground, v["--bg-primary"]);

  const r = Math.max(borderRadius * 2, 6);
  const tail = Math.max(r * 0.25, 2);

  function bubble(isOwn: boolean, hasTail: boolean): React.CSSProperties {
    const br = isOwn
      ? `${r}px ${hasTail ? tail : r}px ${hasTail ? tail : r}px ${r}px`
      : `${hasTail ? tail : r}px ${r}px ${r}px ${hasTail ? tail : r}px`;

    const base: React.CSSProperties = { borderRadius: br };

    switch (bubbleStyle) {
      case "flat":
        return {
          ...base,
          background: isOwn ? v["--bubble-own"] : v["--bubble-other"],
          boxShadow: isOwn
            ? `inset 2px 0 0 ${accentColor}, ${v["--shadow-sm"]}`
            : v["--shadow-sm"],
        };
      case "gradient":
        return {
          ...base,
          background: isOwn
            ? `linear-gradient(160deg, ${v["--bubble-own"]} 0%, ${hexA(accentColor, 0.1)} 100%)`
            : `linear-gradient(160deg, ${v["--bubble-other"]} 0%, ${v["--bg-tertiary"]} 100%)`,
          boxShadow: isOwn
            ? `inset 2px 0 0 ${accentColor}, ${v["--shadow-sm"]}`
            : v["--shadow-sm"],
        };
      case "outlined":
        return {
          ...base,
          background: "transparent",
          boxShadow: isOwn
            ? `inset 0 0 0 1px ${hexA(accentColor, 0.3)}`
            : `inset 0 0 0 1px ${v["--border-primary"]}`,
        };
    }
  }

  return (
    <div
      className="overflow-hidden"
      style={{
        borderRadius: `${borderRadius}px`,
        border: `1px solid ${v["--border-primary"]}`,
      }}
    >
      <div
        className="h-9 px-3 flex items-center gap-2"
        style={{
          background: v["--bg-secondary"],
          borderBottom: `1px solid ${v["--border-primary"]}`,
        }}
      >
        <div
          style={{
            width: 24,
            height: 24,
            borderRadius: `${borderRadius}px`,
            background: v["--bg-elevated"],
          }}
        />
        <div className="flex-1">
          <div
            style={{
              height: 7,
              width: 48,
              borderRadius: `${borderRadius}px`,
              background: v["--text-primary"],
              opacity: 0.8,
            }}
          />
          <div
            style={{
              height: 5,
              width: 72,
              borderRadius: `${borderRadius}px`,
              background: v["--text-disabled"],
              marginTop: 3,
            }}
          />
        </div>
      </div>

      <div
        className="px-3 py-3 space-y-1 min-h-[130px]"
        style={{ background: v["--bg-primary"], ...bgStyle }}
      >
        <div className="flex justify-start mt-1">
          <div className="px-2.5 py-[5px] max-w-[75%]" style={bubble(false, true)}>
            <span style={{ color: v["--text-primary"], fontSize: 11 }}>
              Привет! Как дела?
            </span>
            <div className="flex items-center justify-end gap-1 mt-0.5">
              <Lock style={{ width: 8, height: 8, color: "#10B981" }} />
              <span style={{ color: v["--text-disabled"], fontSize: 9 }}>12:30</span>
            </div>
          </div>
        </div>

        <div className="flex justify-end mt-2">
          <div className="px-2.5 py-[5px] max-w-[75%]" style={bubble(true, true)}>
            <span style={{ color: v["--text-primary"], fontSize: 11 }}>
              Всё отлично, разрабатываю Koto
            </span>
            <div className="flex items-center justify-end gap-1 mt-0.5">
              <Lock style={{ width: 8, height: 8, color: "#10B981" }} />
              <CheckCheck style={{ width: 10, height: 10, color: accentColor }} />
              <span style={{ color: v["--text-disabled"], fontSize: 9 }}>12:31</span>
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <div className="px-2.5 py-[5px] max-w-[75%]" style={bubble(true, false)}>
            <span style={{ color: v["--text-primary"], fontSize: 11 }}>
              ZKP anti-spam работает 🔥
            </span>
            <div className="flex items-center justify-end gap-1 mt-0.5">
              <Check style={{ width: 10, height: 10, color: v["--text-disabled"] }} />
              <span style={{ color: v["--text-disabled"], fontSize: 9 }}>12:31</span>
            </div>
          </div>
        </div>

        <div className="flex justify-start mt-2">
          <div className="px-2.5 py-[5px] max-w-[75%]" style={bubble(false, true)}>
            <span style={{ color: v["--text-primary"], fontSize: 11 }}>
              Sealed Sender активен?
            </span>
          </div>
        </div>
      </div>

      <div
        className="h-8 px-3 flex items-center gap-2"
        style={{
          background: v["--bg-secondary"],
          borderTop: `1px solid ${v["--border-primary"]}`,
        }}
      >
        <div
          className="flex-1 h-5"
          style={{
            background: v["--bg-tertiary"],
            borderRadius: `${borderRadius}px`,
          }}
        />
        <div
          className="w-5 h-5 flex items-center justify-center"
          style={{
            background: accentColor,
            borderRadius: `${borderRadius}px`,
          }}
        >
          <Check style={{ width: 12, height: 12, color: v["--bg-primary"] }} />
        </div>
      </div>
    </div>
  );
});

function resolveBackground(
  bg: { type: string; value: string },
  fallback: string
): React.CSSProperties {
  if (bg.type === "solid" && bg.value !== "transparent") return { background: bg.value };
  if (bg.type === "gradient") return { background: bg.value };
  if (bg.type === "image") return { backgroundImage: `url(${bg.value})`, backgroundSize: "cover" };
  return {};
}

function hexA(hex: string, a: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}
