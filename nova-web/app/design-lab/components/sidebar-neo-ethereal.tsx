"use client";

import { motion } from "framer-motion";
import { Search, SquarePen, Bot, Users, Heart } from "lucide-react";
import type { MockChat, Theme } from "../mock-data";
import { MOCK_CHATS } from "../mock-data";
import { NEO_ETHEREAL, HAPTIC_SPRING, FLOAT_BEZIER, STAGGER_DELAY } from "../themes/future-styles";

function Avatar({ chat, size = 44, shadow }: { chat: MockChat; size?: number; shadow: string }) {
  return (
    <div
      className="flex items-center justify-center text-white font-semibold shrink-0"
      style={{
        width: size, height: size, borderRadius: size * 0.38,
        background: `linear-gradient(145deg, ${chat.color}80, ${chat.color}C0)`,
        fontSize: size * 0.3,
        boxShadow: `0 4px 20px ${chat.color}20`,
      }}
    >
      {chat.initials}
    </div>
  );
}

const listVariants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: STAGGER_DELAY } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { ease: FLOAT_BEZIER, duration: 0.5 } },
};

export function SidebarNeoEthereal({ theme }: { theme: Theme }) {
  const t = NEO_ETHEREAL[theme];
  const activeId = "1";

  return (
    <div
      className="flex flex-col h-[600px] overflow-hidden"
      style={{
        background: t.bg,
        borderRadius: t.radius,
        boxShadow: t.shadow,
      }}
    >
      <div className="px-5 pt-5 pb-2">
        <div className="flex items-center justify-between mb-4">
          <span style={{ color: t.text, fontSize: 20, fontWeight: 700, letterSpacing: "-0.02em" }}>
            Сообщения
          </span>
          <motion.button
            whileTap={{ scale: 0.92 }}
            whileHover={{ y: -1, boxShadow: t.shadowHover }}
            transition={{ ease: FLOAT_BEZIER, duration: 0.3 }}
            className="w-9 h-9 flex items-center justify-center"
            style={{
              borderRadius: 12,
              background: `linear-gradient(135deg, ${t.accent}30, ${t.accent2}30)`,
              boxShadow: `0 4px 20px ${t.accent}10`,
            }}
          >
            <SquarePen size={16} color={t.text} strokeWidth={2} />
          </motion.button>
        </div>
        <motion.div
          whileFocus={{ scale: 1.02 }}
          className="flex items-center gap-2.5 px-4 py-3"
          style={{
            background: t.surface,
            borderRadius: t.radius - 4,
            boxShadow: `inset 0 2px 8px ${t.accent}06`,
          }}
        >
          <Search size={16} color={t.muted} strokeWidth={1.5} />
          <span style={{ color: t.muted, fontSize: 14 }}>Найти...</span>
        </motion.div>
      </div>

      <motion.div
        className="flex-1 overflow-y-auto px-3 py-1"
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
              whileHover={{ y: -2, boxShadow: active ? t.shadowHover : t.shadow }}
              transition={{ ease: FLOAT_BEZIER, duration: 0.3 }}
              className="flex items-center gap-3 px-4 py-3 mb-2 cursor-pointer"
              style={{
                borderRadius: t.radius - 4,
                background: active ? t.surfaceHover : t.surface,
                boxShadow: active ? t.shadow : "none",
                willChange: "transform",
              }}
            >
              <div className="relative">
                <Avatar chat={chat} size={44} shadow={t.shadow} />
                {chat.online && (
                  <span
                    className="absolute -bottom-0.5 -right-0.5 w-3 h-3"
                    style={{
                      borderRadius: 6,
                      background: `linear-gradient(135deg, ${t.accent}, ${t.accent2})`,
                      border: `2.5px solid ${t.bg}`,
                      boxShadow: `0 2px 8px ${t.accent}40`,
                    }}
                  />
                )}
                {chat.isBot && (
                  <span
                    className="absolute -bottom-0.5 -right-0.5 w-4 h-4 flex items-center justify-center"
                    style={{
                      borderRadius: 8,
                      background: `linear-gradient(135deg, ${t.accent}, ${t.accent2})`,
                      border: `2px solid ${t.bg}`,
                    }}
                  >
                    <Bot size={9} color="#fff" />
                  </span>
                )}
              </div>

              <div className="flex-1 min-w-0">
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
                        boxShadow: `0 4px 12px ${t.accent}30`,
                      }}
                    >
                      {chat.unread}
                    </span>
                  )}
                </div>
              </div>
            </motion.div>
          );
        })}
      </motion.div>

      <div className="px-4 pb-4 pt-2">
        <div
          className="flex items-center justify-around py-3"
          style={{
            background: t.surface,
            borderRadius: t.radius,
            boxShadow: t.shadow,
          }}
        >
          {[
            { icon: Heart, label: "Избранное", color: t.accent },
            { icon: Users, label: "Контакты", color: t.muted },
            { icon: Bot, label: "Боты", color: t.muted },
          ].map((tab) => (
            <motion.div
              key={tab.label}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.92 }}
              transition={{ ease: FLOAT_BEZIER, duration: 0.25 }}
              className="flex flex-col items-center gap-0.5 cursor-pointer"
            >
              <tab.icon size={20} color={tab.color} strokeWidth={1.5} />
              <span style={{ color: tab.color, fontSize: 10 }}>{tab.label}</span>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
