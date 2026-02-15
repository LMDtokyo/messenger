"use client";

import { useThemeStore } from "@shared/stores/theme-store";
import { Icon } from "@shared/ui/icon";
import { Check } from "lucide-react";
import type { BubbleStyle } from "@shared/config/themes";

interface StyleOption {
  id: BubbleStyle;
  label: string;
  description: string;
}

const OPTIONS: StyleOption[] = [
  { id: "flat", label: "Flat", description: "Сплошной цвет без эффектов" },
  { id: "gradient", label: "Gradient", description: "Лёгкий градиент с глубиной" },
  { id: "outlined", label: "Outlined", description: "Только обводка, прозрачный фон" },
];

export function BubbleStylePicker() {
  const { bubbleStyle, setBubbleStyle } = useThemeStore();

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2">
        {OPTIONS.map((opt) => {
          const active = bubbleStyle === opt.id;
          return (
            <button
              key={opt.id}
              onClick={() => setBubbleStyle(opt.id)}
              className={`p-3 rounded transition-all text-left ${
                active
                  ? "ring-2 ring-[var(--accent-color)] bg-[var(--accent-color-10)]"
                  : "surface hover:ring-1 hover:ring-[var(--border-primary)]"
              }`}
            >
              <BubblePreview style={opt.id} />
              <div className="flex items-center gap-1.5 mt-2">
                {active && <Icon icon={Check} size={12} className="text-[var(--accent-color)]" />}
                <span className={`text-xs font-medium ${active ? "text-[var(--accent-color)]" : "text-text-primary"}`}>
                  {opt.label}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function BubblePreview({ style }: { style: BubbleStyle }) {
  const ownStyle = getBubbleCSS(style, true);
  const otherStyle = getBubbleCSS(style, false);

  return (
    <div className="space-y-1.5">
      <div className="flex justify-start">
        <div className="h-5 w-16 rounded-sm" style={otherStyle} />
      </div>
      <div className="flex justify-end">
        <div className="h-5 w-20 rounded-sm" style={ownStyle} />
      </div>
      <div className="flex justify-start">
        <div className="h-5 w-12 rounded-sm" style={otherStyle} />
      </div>
    </div>
  );
}

function getBubbleCSS(style: BubbleStyle, isOwn: boolean): React.CSSProperties {
  switch (style) {
    case "flat":
      return {
        background: isOwn ? "var(--bubble-own)" : "var(--bubble-other)",
        borderLeft: isOwn ? "2px solid var(--accent-color)" : "none",
      };
    case "gradient":
      return {
        background: isOwn
          ? "linear-gradient(135deg, var(--bubble-own) 0%, var(--accent-color-10) 100%)"
          : `linear-gradient(135deg, var(--bubble-other) 0%, var(--bg-tertiary) 100%)`,
        borderLeft: isOwn ? "2px solid var(--accent-color)" : "none",
      };
    case "outlined":
      return {
        background: "transparent",
        border: `1px solid ${isOwn ? "var(--accent-color-30)" : "var(--border-primary)"}`,
      };
  }
}
