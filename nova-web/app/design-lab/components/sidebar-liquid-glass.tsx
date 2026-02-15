"use client";

import { useRef } from "react";
import { motion, useScroll, useVelocity, useTransform } from "framer-motion";
import { Search, SquarePen, Bot, Users } from "lucide-react";
import type { MockChat, Theme } from "../mock-data";
import { MOCK_CHATS } from "../mock-data";
import { LIQUID_GLASS, HAPTIC_SPRING, STAGGER_DELAY } from "../themes/future-styles";

function GradientBorder({ children, gradient, radius, className }: {
  children: React.ReactNode; gradient: string; radius: number; className?: string;
}) {
  return (
    <div style={{ background: gradient, borderRadius: radius, padding: 1 }} className={className}>
      {children}
    </div>
  );
}

function Avatar({ chat, size = 44 }: { chat: MockChat; size?: number }) {
  return (
    <GradientBorder
      gradient={`linear-gradient(135deg, ${chat.color}60, ${chat.color}20)`}
      radius={size * 0.28}
    >
      <div
        className="flex items-center justify-center text-white font-semibold"
        style={{
          width: size, height: size, borderRadius: size * 0.28 - 1,
          background: `linear-gradient(145deg, ${chat.color}88, ${chat.color}CC)`,
          fontSize: size * 0.3,
        }}
      >
        {chat.initials}
      </div>
    </GradientBorder>
  );
}

const listVariants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: STAGGER_DELAY } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 6 },
  show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 300, damping: 30 } },
};

export function SidebarLiquidGlass({ theme }: { theme: Theme }) {
  const t = LIQUID_GLASS[theme];
  const containerRef = useRef<HTMLDivElement>(null);
  const { scrollY } = useScroll({ container: containerRef });
  const velocity = useVelocity(scrollY);
  const motionBlur = useTransform(velocity, [-800, 0, 800], [3, 0, 3]);
  const activeId = "1";

  return (
    <GradientBorder
      gradient={`linear-gradient(135deg, ${t.accent}30, ${t.accent2}30)`}
      radius={t.radius}
    >
      <div
        className="flex flex-col h-[600px] overflow-hidden"
        style={{
          background: t.bg,
          borderRadius: t.radius - 1,
          backdropFilter: t.blur,
          WebkitBackdropFilter: t.blur,
        }}
      >
        <div className="px-4 pt-5 pb-2">
          <div className="flex items-center justify-between mb-4">
            <span style={{ color: t.text, fontSize: 20, fontWeight: 700, letterSpacing: "-0.01em" }}>
              Сообщения
            </span>
            <motion.button
              whileTap={{ scale: 0.92 }}
              transition={HAPTIC_SPRING}
              className="w-9 h-9 flex items-center justify-center"
              style={{ borderRadius: 12, background: `linear-gradient(135deg, ${t.accent}40, ${t.accent2}40)` }}
            >
              <SquarePen size={16} color={t.text} strokeWidth={2} />
            </motion.button>
          </div>
          <GradientBorder
            gradient={`linear-gradient(135deg, ${t.accent}20, ${t.accent2}20)`}
            radius={16}
          >
            <div
              className="flex items-center gap-2.5 px-3.5 py-2.5"
              style={{ background: t.surface, borderRadius: 12, backdropFilter: t.blur }}
            >
              <Search size={16} color={t.muted} strokeWidth={1.5} />
              <span style={{ color: t.muted, fontSize: 14 }}>Найти...</span>
            </div>
          </GradientBorder>
        </div>

        <motion.div
          ref={containerRef}
          className="flex-1 overflow-y-auto px-2 py-1"
          variants={listVariants}
          initial="hidden"
          animate="show"
        >
          {MOCK_CHATS.map((chat) => {
            const active = chat.id === activeId;
            return (
              <motion.div
                key={chat.id}
                variants={itemVariants}
                whileTap={{ scale: 0.97 }}
                transition={HAPTIC_SPRING}
                className="flex items-center gap-3 px-3 py-3 mb-1 cursor-pointer relative"
                style={{
                  borderRadius: 12,
                  background: active ? t.surfaceHover : "transparent",
                  willChange: "transform",
                }}
              >
                {active && (
                  <motion.div
                    layoutId="liquid-active"
                    className="absolute left-0 top-3 bottom-3 w-[3px]"
                    style={{
                      borderRadius: 2,
                      background: `linear-gradient(180deg, ${t.accent}, ${t.accent2})`,
                    }}
                    transition={{ type: "spring", stiffness: 300, damping: 30 }}
                  />
                )}
                <div className="relative">
                  <Avatar chat={chat} />
                  {chat.online && (
                    <span
                      className="absolute -bottom-0.5 -right-0.5 w-3 h-3"
                      style={{ borderRadius: 6, background: t.accent, border: `2.5px solid ${t.bg}` }}
                    />
                  )}
                  {chat.isBot && (
                    <span
                      className="absolute -bottom-0.5 -right-0.5 w-4 h-4 flex items-center justify-center"
                      style={{ borderRadius: 7, background: t.accent, border: `2px solid ${t.bg}` }}
                    >
                      <Bot size={9} color="#fff" />
                    </span>
                  )}
                </div>
                <motion.div className="flex-1 min-w-0" style={{ filter: useTransform(motionBlur, (v) => `blur(${v * 0.3}px)`) }}>
                  <div className="flex justify-between items-baseline">
                    <span style={{ color: t.text, fontSize: 14, fontWeight: 600 }} className="truncate">{chat.name}</span>
                    <span style={{ color: t.muted, fontSize: 12 }} className="shrink-0 ml-2">{chat.time}</span>
                  </div>
                  <div className="flex justify-between items-center mt-1">
                    <span style={{ color: t.secondary, fontSize: 13 }} className="truncate">{chat.message}</span>
                    {chat.unread > 0 && (
                      <span
                        className="shrink-0 ml-2 min-w-[22px] h-[22px] px-1.5 flex items-center justify-center text-white font-semibold"
                        style={{
                          borderRadius: 11, fontSize: 11,
                          background: `linear-gradient(135deg, ${t.accent}, ${t.accent2})`,
                        }}
                      >
                        {chat.unread}
                      </span>
                    )}
                  </div>
                </motion.div>
              </motion.div>
            );
          })}
        </motion.div>

        <div className="px-3 pb-4 pt-2">
          <GradientBorder gradient={`linear-gradient(135deg, ${t.accent}15, ${t.accent2}15)`} radius={20}>
            <div
              className="flex items-center justify-around py-2.5"
              style={{ background: t.surface, borderRadius: 12, backdropFilter: t.blur }}
            >
              {[
                { icon: Users, label: "Контакты" },
                { icon: Bot, label: "Боты" },
              ].map((tab) => (
                <div key={tab.label} className="flex flex-col items-center gap-0.5 cursor-pointer">
                  <tab.icon size={20} color={t.secondary} strokeWidth={1.5} />
                  <span style={{ color: t.secondary, fontSize: 10 }}>{tab.label}</span>
                </div>
              ))}
            </div>
          </GradientBorder>
        </div>
      </div>
    </GradientBorder>
  );
}
