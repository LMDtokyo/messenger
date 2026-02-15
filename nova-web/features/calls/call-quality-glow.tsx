"use client";

import { useMemo } from "react";
import type { QualityLevel } from "@shared/lib/bandwidth-estimator";

interface CallQualityGlowProps {
  quality: QualityLevel;
  amplitude: number;
  size: number;
  children: React.ReactNode;
}

const GLOW_COLORS: Record<QualityLevel, { r: number; g: number; b: number }> = {
  hd:      { r: 91, g: 168, b: 143 },
  normal:  { r: 155, g: 139, b: 180 },
  economy: { r: 245, g: 158, b: 11 },
};

export function CallQualityGlow({ quality, amplitude, size, children }: CallQualityGlowProps) {
  const style = useMemo(() => {
    const c = GLOW_COLORS[quality];
    const spread = 8 + amplitude * 14;
    const blur = 12 + amplitude * 10;
    const opacity = 0.25 + amplitude * 0.2;
    const borderOpacity = 0.2 + amplitude * 0.15;

    return {
      width: size,
      height: size,
      borderRadius: "50%",
      border: `2px solid rgba(${c.r},${c.g},${c.b},${borderOpacity})`,
      boxShadow: `0 0 ${blur}px ${spread}px rgba(${c.r},${c.g},${c.b},${opacity})`,
      transition: "box-shadow 150ms ease-out, border-color 150ms ease-out",
      position: "relative" as const,
      display: "flex",
      alignItems: "center" as const,
      justifyContent: "center" as const,
    };
  }, [quality, amplitude, size]);

  return <div style={style}>{children}</div>;
}
