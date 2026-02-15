"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { MessageSquare, Search, Phone, Settings, User, Bell } from "lucide-react";
import type { Theme } from "../mock-data";

const TABS = [
  { icon: MessageSquare, label: "Чаты" },
  { icon: Search, label: "Поиск" },
  { icon: Phone, label: "Звонки" },
  { icon: Settings, label: "Настройки" },
  { icon: User, label: "Профиль" },
];

export function TabBarClassicIos({ theme }: { theme: Theme }) {
  const [active, setActive] = useState(0);
  const dark = theme === "dark";
  const bg = dark ? "rgba(28,28,30,0.85)" : "rgba(249,249,249,0.94)";
  const border = dark ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.08)";
  const accent = dark ? "#0A84FF" : "#007AFF";
  const inactive = "#8E8E93";

  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: dark ? "#000" : "#F2F2F7" }}>
      <div className="h-24 flex items-end">
        <span className="px-4 pb-14 text-xs font-semibold" style={{ color: inactive }}>
          Classic iOS
        </span>
      </div>
      <div
        className="flex items-center justify-around py-1.5 px-1"
        style={{
          background: bg,
          backdropFilter: "blur(20px)",
          borderTop: `0.5px solid ${border}`,
          fontFamily: "-apple-system, system-ui, sans-serif",
        }}
      >
        {TABS.map((tab, i) => (
          <button key={tab.label} onClick={() => setActive(i)} className="flex flex-col items-center gap-0.5 min-w-[50px] py-1">
            <tab.icon size={22} color={i === active ? accent : inactive} strokeWidth={i === active ? 2 : 1.5} />
            <span style={{ fontSize: 10, color: i === active ? accent : inactive }}>{tab.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function TabBarFloatingDock({ theme }: { theme: Theme }) {
  const [active, setActive] = useState(0);
  const dark = theme === "dark";
  const bg = dark ? "rgba(17,24,39,0.8)" : "rgba(255,255,255,0.85)";
  const accent = "#00F0FF";
  const inactive = dark ? "#475569" : "#94A3B8";

  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: dark ? "#0A0E1A" : "#F8FAFC" }}>
      <div className="h-24 flex items-end">
        <span className="px-4 pb-14 text-xs font-semibold" style={{ color: inactive }}>
          Floating Dock
        </span>
      </div>
      <div className="flex justify-center pb-3 px-4">
        <div
          className="flex items-center gap-1 px-2 py-2 rounded-2xl"
          style={{
            background: bg,
            backdropFilter: "blur(24px)",
            border: `1px solid ${dark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.05)"}`,
            boxShadow: dark
              ? "0 8px 32px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.05)"
              : "0 8px 32px rgba(0,0,0,0.12), inset 0 1px 0 rgba(255,255,255,0.8)",
          }}
        >
          {TABS.map((tab, i) => (
            <motion.button
              key={tab.label}
              onClick={() => setActive(i)}
              className="relative flex items-center justify-center w-12 h-10 rounded-xl"
              whileTap={{ scale: 0.9 }}
            >
              {i === active && (
                <motion.div
                  layoutId="dock-active"
                  className="absolute inset-0 rounded-xl"
                  style={{ background: `${accent}20` }}
                  transition={{ type: "spring", stiffness: 400, damping: 30 }}
                />
              )}
              <tab.icon
                size={20}
                color={i === active ? accent : inactive}
                strokeWidth={i === active ? 2 : 1.5}
                className="relative z-10"
              />
            </motion.button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function TabBarDynamicIsland({ theme }: { theme: Theme }) {
  const [active, setActive] = useState(0);
  const [notification, setNotification] = useState(false);
  const dark = theme === "dark";
  const bg = dark ? "#1C1C1E" : "#2C2C2E";
  const accent = "#00F0FF";
  const inactive = "#636366";

  return (
    <div className="rounded-2xl overflow-hidden" style={{ background: dark ? "#000" : "#F2F2F7" }}>
      <div className="h-24 flex items-end justify-between px-4 pb-14">
        <span className="text-xs font-semibold" style={{ color: inactive }}>Dynamic Island</span>
        <button
          onClick={() => setNotification(!notification)}
          className="px-2.5 py-1 rounded-full text-xs flex items-center gap-1"
          style={{ background: notification ? "#EF4444" : dark ? "#2C2C2E" : "#E5E5EA", color: notification ? "#fff" : inactive }}
        >
          <Bell size={10} /> {notification ? "ON" : "OFF"}
        </button>
      </div>
      <div className="flex justify-center pb-3 px-4">
        <motion.div
          animate={{
            width: notification ? 320 : 240,
            paddingTop: notification ? 12 : 8,
            paddingBottom: notification ? 12 : 8,
          }}
          transition={{ type: "spring", stiffness: 400, damping: 35 }}
          className="flex flex-col items-center rounded-xl overflow-hidden"
          style={{ background: bg }}
        >
          <AnimatedNotification show={notification} />
          <div className="flex items-center gap-1 px-2">
            {TABS.slice(0, 4).map((tab, i) => (
              <motion.button
                key={tab.label}
                onClick={() => setActive(i)}
                className="flex items-center justify-center w-12 h-8 rounded-full"
                whileTap={{ scale: 0.85 }}
              >
                <tab.icon size={18} color={i === active ? accent : inactive} strokeWidth={i === active ? 2 : 1.5} />
              </motion.button>
            ))}
          </div>
        </motion.div>
      </div>
    </div>
  );
}

function AnimatedNotification({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      className="flex items-center gap-2 px-4 pb-2 w-full"
    >
      <div className="w-8 h-8 rounded-full bg-[#6366F1] flex items-center justify-center text-white text-xs font-bold shrink-0">
        AL
      </div>
      <div className="flex-1 min-w-0">
        <span className="text-xs text-white font-medium block truncate">Alice</span>
        <span className="text-[10px] text-[#AEAEB2] truncate block">Привет! Как дела?</span>
      </div>
      <span className="text-[10px] text-[#636366] shrink-0">сейчас</span>
    </motion.div>
  );
}
