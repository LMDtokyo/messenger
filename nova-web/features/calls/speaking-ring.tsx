"use client";

import { useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ORGANIC_SPRING } from "@shared/config/motion";

interface SpeakingRingProps {
  active: boolean;
  amplitude: number;
  size: number;
  children: React.ReactNode;
}

const RING_COLOR = { r: 0, g: 240, b: 255 };

export function SpeakingRing({ active, amplitude, size, children }: SpeakingRingProps) {
  const ringSize = size + 12;

  const ringStyle = useMemo(() => {
    const spread = 6 + amplitude * 18;
    const blur = 10 + amplitude * 16;
    const opacity = 0.15 + amplitude * 0.25;
    const borderOpacity = 0.3 + amplitude * 0.3;
    const { r, g, b } = RING_COLOR;

    return {
      width: ringSize,
      height: ringSize,
      borderRadius: "50%",
      border: `2px solid rgba(${r},${g},${b},${borderOpacity})`,
      boxShadow: [
        `0 0 ${blur}px ${spread}px rgba(${r},${g},${b},${opacity})`,
        `inset 0 0 ${blur * 0.4}px rgba(${r},${g},${b},${opacity * 0.5})`,
      ].join(", "),
      display: "flex",
      alignItems: "center" as const,
      justifyContent: "center" as const,
    };
  }, [amplitude, ringSize]);

  return (
    <div
      className="relative flex items-center justify-center"
      style={{ width: ringSize, height: ringSize }}
    >
      <AnimatePresence>
        {active && (
          <motion.div
            key="ring"
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.92 }}
            transition={ORGANIC_SPRING}
            className="absolute inset-0"
            style={ringStyle}
          />
        )}
      </AnimatePresence>
      <div className="relative z-10">{children}</div>
    </div>
  );
}
