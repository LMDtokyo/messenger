"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { MessageSquare, Users, Bot, Settings, Heart } from "lucide-react";
import type { Theme } from "../mock-data";
import { LIQUID_GLASS, NEO_ETHEREAL, HAPTIC_SPRING, FLOAT_BEZIER } from "../themes/future-styles";

const TABS = [
  { icon: MessageSquare, label: "Чаты" },
  { icon: Users, label: "Контакты" },
  { icon: Heart, label: "Избранное" },
  { icon: Bot, label: "Боты" },
  { icon: Settings, label: "Настройки" },
];

function LiquidBottomBar({ theme }: { theme: Theme }) {
  const t = LIQUID_GLASS[theme];
  const [active, setActive] = useState(0);

  return (
    <div className="space-y-2">
      <div
        className="px-3 py-2"
        style={{
          background: t.bg, borderRadius: t.radius,
          border: `1px solid ${t.border}`,
          backdropFilter: t.blur,
        }}
      >
        <div className="flex items-center justify-around relative">
          {TABS.map((tab, i) => (
            <motion.button
              key={tab.label}
              onClick={() => setActive(i)}
              whileTap={{ scale: 0.88 }}
              transition={HAPTIC_SPRING}
              className="relative flex flex-col items-center gap-0.5 py-2 px-3 z-10"
            >
              {i === active && (
                <motion.div
                  layoutId="liquid-drop"
                  className="absolute inset-0"
                  style={{
                    borderRadius: "50% 50% 50% 50% / 55% 55% 45% 45%",
                    background: `linear-gradient(180deg, ${t.accent}18, ${t.accent2}08)`,
                    border: `1px solid ${t.accent}20`,
                  }}
                  transition={{ type: "spring", stiffness: 350, damping: 28 }}
                />
              )}
              <tab.icon
                size={20}
                color={i === active ? t.accent : t.muted}
                strokeWidth={i === active ? 2 : 1.5}
                style={{ position: "relative", zIndex: 1 }}
              />
              <span
                className="relative z-10"
                style={{
                  color: i === active ? t.accent : t.muted,
                  fontSize: 9, fontWeight: i === active ? 600 : 400,
                }}
              >
                {tab.label}
              </span>
            </motion.button>
          ))}
        </div>
      </div>
      <p className="text-center" style={{ color: t.muted, fontSize: 10 }}>
        Liquid Drop — переключите вкладки
      </p>
    </div>
  );
}

function EtherealBottomBar({ theme }: { theme: Theme }) {
  const t = NEO_ETHEREAL[theme];
  const [active, setActive] = useState(0);

  return (
    <div className="space-y-2">
      <div
        className="px-2 py-2"
        style={{
          background: t.surface, borderRadius: t.radius,
          boxShadow: t.shadow,
        }}
      >
        <div className="flex items-center justify-around relative">
          {TABS.map((tab, i) => (
            <motion.button
              key={tab.label}
              onClick={() => setActive(i)}
              whileTap={{ scale: 0.88 }}
              whileHover={{ y: -2 }}
              transition={{ ease: FLOAT_BEZIER, duration: 0.25 }}
              className="relative flex flex-col items-center gap-0.5 py-2 px-3 z-10"
            >
              {i === active && (
                <motion.div
                  layoutId="ethereal-glow"
                  className="absolute inset-0"
                  style={{
                    borderRadius: 12,
                    background: `radial-gradient(ellipse at 50% 40%, ${t.accent}15, transparent 70%)`,
                    boxShadow: `0 4px 24px ${t.accent}15`,
                  }}
                  transition={{ ease: FLOAT_BEZIER, duration: 0.4 }}
                />
              )}
              <motion.div
                animate={{ scale: i === active ? 1.1 : 1 }}
                transition={{ ease: FLOAT_BEZIER, duration: 0.3 }}
                style={{ position: "relative", zIndex: 1 }}
              >
                <tab.icon
                  size={20}
                  color={i === active ? t.accent : t.muted}
                  strokeWidth={i === active ? 2 : 1.5}
                />
              </motion.div>
              <span
                className="relative z-10"
                style={{
                  color: i === active ? t.accent : t.muted,
                  fontSize: 9, fontWeight: i === active ? 600 : 400,
                }}
              >
                {tab.label}
              </span>
            </motion.button>
          ))}
        </div>
      </div>
      <p className="text-center" style={{ color: t.muted, fontSize: 10 }}>
        Ethereal Glow — переключите вкладки
      </p>
    </div>
  );
}

export function UltraSoftBottomBars({ theme }: { theme: Theme }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <LiquidBottomBar theme={theme} />
      <EtherealBottomBar theme={theme} />
    </div>
  );
}
