"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Search, SlidersHorizontal, UserPlus, Users, X } from "lucide-react";
import type { Theme } from "../mock-data";

const SPRING = { type: "spring" as const, stiffness: 300, damping: 25 };

export function NavActionsFab({ theme }: { theme: Theme }) {
  const [open, setOpen] = useState(false);
  const dark = theme === "dark";
  const accent = "#00F0FF";
  const bg = dark ? "#111827" : "#F1F5F9";
  const text = dark ? "#E2E8F0" : "#0F172A";
  const secondary = dark ? "#64748B" : "#94A3B8";

  return (
    <div className="relative h-[200px] rounded-2xl overflow-hidden flex items-end justify-end p-4"
      style={{ background: dark ? "#0A0E1A" : "#F8FAFC" }}
    >
      <span className="absolute top-3 left-4 text-xs font-semibold" style={{ color: secondary }}>
        FAB (Floating Action)
      </span>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.8 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.8 }}
            transition={SPRING}
            className="absolute bottom-20 right-4 flex flex-col gap-2"
          >
            {[
              { icon: UserPlus, label: "Контакт" },
              { icon: Users, label: "Группа" },
              { icon: Search, label: "Поиск" },
            ].map((item) => (
              <motion.div key={item.label} className="flex items-center gap-2 justify-end">
                <span className="px-2.5 py-1 rounded-lg text-xs font-medium" style={{ background: bg, color: text }}>
                  {item.label}
                </span>
                <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: bg }}>
                  <item.icon size={18} color={accent} strokeWidth={1.5} />
                </div>
              </motion.div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        animate={{ rotate: open ? 45 : 0 }}
        transition={SPRING}
        onClick={() => setOpen(!open)}
        className="w-14 h-14 rounded-full flex items-center justify-center shadow-lg"
        style={{ background: accent }}
      >
        <Plus size={24} color="#000" strokeWidth={2} />
      </motion.button>
    </div>
  );
}

export function NavActionsHeader({ theme }: { theme: Theme }) {
  const dark = theme === "dark";
  const bg = dark ? "#0A0E1A" : "#F8FAFC";
  const surface = dark ? "#111827" : "#E2E8F0";
  const text = dark ? "#E2E8F0" : "#0F172A";
  const secondary = dark ? "#64748B" : "#94A3B8";

  return (
    <div className="h-[200px] rounded-2xl overflow-hidden" style={{ background: bg }}>
      <span className="block pt-3 px-4 text-xs font-semibold" style={{ color: secondary }}>
        Header Embedded
      </span>
      <div className="flex items-center gap-2 px-3 pt-4 pb-3" style={{ borderBottom: `1px solid ${dark ? "#1E293B" : "#E2E8F0"}` }}>
        <div className="flex-1 flex items-center gap-2 px-3 py-2 rounded-xl" style={{ background: surface }}>
          <Search size={14} color={secondary} strokeWidth={1.5} />
          <span style={{ color: secondary, fontSize: 13 }}>Поиск...</span>
        </div>
        <button className="p-2 rounded-xl transition-colors" style={{ background: surface }}>
          <SlidersHorizontal size={16} color={secondary} strokeWidth={1.5} />
        </button>
      </div>
      <div className="flex gap-2 px-3 pt-3">
        {["Все", "Непрочитанные", "Группы", "Боты"].map((f, i) => (
          <button
            key={f}
            className="px-3 py-1.5 rounded-full text-xs font-medium transition-colors"
            style={{
              background: i === 0 ? "#00F0FF" : surface,
              color: i === 0 ? "#000" : text,
            }}
          >
            {f}
          </button>
        ))}
      </div>
    </div>
  );
}

export function NavActionsSearch({ theme }: { theme: Theme }) {
  const dark = theme === "dark";
  const bg = dark ? "#0A0E1A" : "#F8FAFC";
  const secondary = dark ? "#64748B" : "#94A3B8";

  return (
    <div className="h-[200px] rounded-2xl overflow-hidden flex flex-col" style={{ background: bg }}>
      <span className="block pt-3 px-4 text-xs font-semibold" style={{ color: secondary }}>
        Spotlight Search
      </span>
      <div className="flex-1 flex items-center justify-center px-6">
        <div
          className="w-full flex items-center gap-3 px-4 py-3 rounded-2xl"
          style={{
            background: dark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)",
            backdropFilter: "blur(20px)",
            border: `1px solid ${dark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.06)"}`,
            boxShadow: dark ? "0 8px 32px rgba(0,0,0,0.4)" : "0 8px 32px rgba(0,0,0,0.08)",
          }}
        >
          <Search size={18} color={secondary} strokeWidth={1.5} />
          <span style={{ color: secondary, fontSize: 14 }}>Поиск по Koto...</span>
          <span className="ml-auto px-2 py-0.5 rounded text-xs" style={{ background: dark ? "#1E293B" : "#CBD5E1", color: secondary }}>
            ⌘K
          </span>
        </div>
      </div>
    </div>
  );
}
