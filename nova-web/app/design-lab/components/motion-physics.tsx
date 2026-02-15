"use client";

import { useRef, useState } from "react";
import { motion, useScroll, useVelocity, useTransform, AnimatePresence } from "framer-motion";
import { Sparkles, Zap, MousePointer, Layers } from "lucide-react";
import type { Theme } from "../mock-data";
import { HAPTIC_SPRING, FLOAT_BEZIER, STAGGER_DELAY } from "../themes/future-styles";

const DEMO_ITEMS = [
  { label: "Sealed Sender", color: "#10B981" },
  { label: "Double Ratchet", color: "#6366F1" },
  { label: "Zero-Knowledge", color: "#F59E0B" },
  { label: "OHTTP Relay", color: "#00F0FF" },
  { label: "MLS Protocol", color: "#EC4899" },
  { label: "BIP-39 Auth", color: "#8B5CF6" },
  { label: "E2E Encryption", color: "#3B82F6" },
  { label: "Key Rotation", color: "#EF4444" },
];

const listVariants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: STAGGER_DELAY } },
};

const itemVariants = {
  hidden: { opacity: 0, x: -12 },
  show: { opacity: 1, x: 0, transition: { type: "spring", stiffness: 300, damping: 25 } },
};

function AdaptiveBlurDemo({ theme }: { theme: Theme }) {
  const dark = theme === "dark";
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollY } = useScroll({ container: containerRef });
  const velocity = useVelocity(scrollY);
  const blur = useTransform(velocity, [-600, 0, 600], [4, 0, 4]);
  const opacity = useTransform(velocity, [-600, 0, 600], [0.7, 1, 0.7]);

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 mb-2">
        <Layers size={14} color={dark ? "#A8F0E0" : "#2EC49A"} />
        <span style={{ color: dark ? "#E2E8F0" : "#0F172A", fontSize: 13, fontWeight: 600 }}>
          Adaptive Motion Blur
        </span>
      </div>
      <div
        ref={containerRef}
        className="h-48 overflow-y-auto rounded-2xl p-3 space-y-2"
        style={{
          background: dark ? "#0A0E14" : "#F4FBF9",
          border: `1px solid ${dark ? "rgba(168,240,224,0.08)" : "rgba(168,240,224,0.15)"}`,
        }}
      >
        {[...DEMO_ITEMS, ...DEMO_ITEMS].map((item, i) => (
          <motion.div
            key={`${item.label}-${i}`}
            className="flex items-center gap-3 px-3 py-2.5 rounded-xl"
            style={{
              background: `${item.color}08`,
              border: `1px solid ${item.color}15`,
              filter: useTransform(blur, (v) => `blur(${v}px)`),
              opacity,
              willChange: "transform, filter",
            }}
          >
            <div className="w-2 h-2 rounded-full" style={{ background: item.color }} />
            <span style={{ color: dark ? "#E8F4F0" : "#0A2E24", fontSize: 13 }}>{item.label}</span>
          </motion.div>
        ))}
      </div>
      <p style={{ color: dark ? "#4A7568" : "#8AAFA4", fontSize: 10, textAlign: "center" }}>
        Скролльте быстро — элементы размываются
      </p>
    </div>
  );
}

function HapticDemo({ theme }: { theme: Theme }) {
  const dark = theme === "dark";
  const [tapped, setTapped] = useState<number | null>(null);

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2 mb-2">
        <MousePointer size={14} color={dark ? "#F0C4A8" : "#E8A080"} />
        <span style={{ color: dark ? "#E2E8F0" : "#0F172A", fontSize: 13, fontWeight: 600 }}>
          Haptic Feedback Mimicry
        </span>
      </div>
      <div className="grid grid-cols-2 gap-2">
        {[
          { label: "Soft Press", stiffness: 200, damping: 20, scale: 0.95 },
          { label: "Taptic", stiffness: 600, damping: 25, scale: 0.97 },
          { label: "Rigid", stiffness: 800, damping: 15, scale: 0.98 },
          { label: "Bounce", stiffness: 400, damping: 12, scale: 0.93 },
        ].map((cfg, i) => (
          <motion.button
            key={cfg.label}
            whileTap={{ scale: cfg.scale }}
            transition={{ type: "spring", stiffness: cfg.stiffness, damping: cfg.damping }}
            onTapStart={() => setTapped(i)}
            onTap={() => setTimeout(() => setTapped(null), 200)}
            className="px-4 py-3 rounded-xl text-center"
            style={{
              background: tapped === i
                ? (dark ? "rgba(240,196,168,0.08)" : "rgba(232,160,128,0.08)")
                : (dark ? "#1C1920" : "#F8F5F2"),
              boxShadow: dark
                ? "0 4px 20px rgba(240,196,168,0.04)"
                : "0 4px 20px rgba(232,160,128,0.06)",
            }}
          >
            <span style={{ color: dark ? "#F0EBF2" : "#2A2030", fontSize: 12, fontWeight: 500 }}>
              {cfg.label}
            </span>
            <span style={{ color: dark ? "#6E6478" : "#C0B8C8", fontSize: 10 }} className="block mt-0.5">
              {cfg.stiffness}/{cfg.damping} · {cfg.scale}
            </span>
          </motion.button>
        ))}
      </div>
    </div>
  );
}

function StaggerDemo({ theme }: { theme: Theme }) {
  const dark = theme === "dark";
  const [key, setKey] = useState(0);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-2">
          <Sparkles size={14} color={dark ? "#C4B0E0" : "#B8A0D0"} />
          <span style={{ color: dark ? "#E2E8F0" : "#0F172A", fontSize: 13, fontWeight: 600 }}>
            Staggered Entrance
          </span>
        </div>
        <motion.button
          whileTap={{ scale: 0.92, rotate: 180 }}
          transition={HAPTIC_SPRING}
          onClick={() => setKey((k) => k + 1)}
          className="px-2 py-1 rounded-lg"
          style={{
            background: dark ? "rgba(196,176,224,0.1)" : "rgba(184,160,208,0.1)",
            color: dark ? "#C4B0E0" : "#B8A0D0",
            fontSize: 11, fontWeight: 600,
          }}
        >
          <Zap size={12} />
        </motion.button>
      </div>
      <motion.div
        key={key}
        variants={listVariants}
        initial="hidden"
        animate="show"
        className="space-y-1.5"
      >
        {DEMO_ITEMS.slice(0, 6).map((item) => (
          <motion.div
            key={item.label}
            variants={itemVariants}
            className="flex items-center gap-3 px-3 py-2 rounded-xl"
            style={{
              background: dark ? "#1C1920" : "#F8F5F2",
              boxShadow: dark
                ? "0 2px 12px rgba(0,0,0,0.2)"
                : "0 2px 12px rgba(0,0,0,0.04)",
            }}
          >
            <div className="w-7 h-7 rounded-lg flex items-center justify-center"
              style={{ background: `${item.color}15` }}>
              <div className="w-2 h-2 rounded-full" style={{ background: item.color }} />
            </div>
            <span style={{ color: dark ? "#F0EBF2" : "#2A2030", fontSize: 13 }}>{item.label}</span>
          </motion.div>
        ))}
      </motion.div>
      <p style={{ color: dark ? "#6E6478" : "#C0B8C8", fontSize: 10, textAlign: "center" }}>
        Delay: {STAGGER_DELAY}s между элементами · Нажмите молнию для replay
      </p>
    </div>
  );
}

export function MotionPhysics({ theme }: { theme: Theme }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
      <AdaptiveBlurDemo theme={theme} />
      <HapticDemo theme={theme} />
      <StaggerDemo theme={theme} />
    </div>
  );
}
