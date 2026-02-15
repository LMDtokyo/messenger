"use client";

import { useThemeStore } from "@shared/stores/theme-store";

const RADIUS_MARKS = [0, 2, 4, 8, 12, 16];

export function GeometrySlider() {
  const { borderRadius, setBorderRadius } = useThemeStore();

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs text-text-secondary">Border Radius</span>
        <span className="text-xs font-mono text-[var(--accent-color)]">
          {borderRadius}px
        </span>
      </div>

      <input
        type="range"
        min={0}
        max={16}
        step={1}
        value={borderRadius}
        onChange={(e) => setBorderRadius(Number(e.target.value))}
        className="w-full appearance-none h-1.5 rounded-full cursor-pointer"
        style={{
          background: `linear-gradient(to right, var(--accent-color) 0%, var(--accent-color) ${(borderRadius / 16) * 100}%, var(--bg-elevated) ${(borderRadius / 16) * 100}%, var(--bg-elevated) 100%)`,
        }}
      />

      <div className="flex justify-between">
        {RADIUS_MARKS.map((v) => (
          <button
            key={v}
            onClick={() => setBorderRadius(v)}
            className={`w-8 h-8 flex items-center justify-center text-xs transition-colors ${
              borderRadius === v
                ? "text-[var(--accent-color)]"
                : "text-text-disabled hover:text-text-secondary"
            }`}
          >
            {v}
          </button>
        ))}
      </div>

      <div className="flex items-center gap-3 mt-2">
        <PreviewBox radius={borderRadius} label="Button" width="w-20" height="h-8" />
        <PreviewBox radius={borderRadius} label="Card" width="w-24" height="h-14" />
        <PreviewBox radius={Math.min(borderRadius * 3, 48)} label="Bubble" width="w-32" height="h-10" />
      </div>
    </div>
  );
}

function PreviewBox({
  radius,
  label,
  width,
  height,
}: {
  radius: number;
  label: string;
  width: string;
  height: string;
}) {
  return (
    <div
      className={`${width} ${height} flex items-center justify-center border border-[var(--border-primary)]`}
      style={{ borderRadius: `${radius}px`, background: "var(--bg-secondary)" }}
    >
      <span className="text-xs text-text-disabled">{label}</span>
    </div>
  );
}
