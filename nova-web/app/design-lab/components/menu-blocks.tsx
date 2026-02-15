"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Settings, Shield, Bell, Palette, Database, HardDrive,
  Bot, Code, Webhook, MessageSquare, Sparkles, ChevronRight,
} from "lucide-react";
import type { Theme, Concept } from "../mock-data";
import { getVariants, variantLabel } from "../mock-data";

const SPRING = { type: "spring" as const, stiffness: 400, damping: 30 };

interface MenuItemData {
  icon: typeof Settings;
  label: string;
  desc?: string;
  color: string;
  badge?: string;
}

function MenuCard({ title, items, theme, variant }: {
  title: string;
  items: MenuItemData[];
  theme: Theme;
  variant: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const dark = theme === "dark";

  const styles = {
    glass: {
      bg: dark ? "rgba(28,28,30,0.6)" : "rgba(255,255,255,0.7)",
      itemBg: "transparent",
      hoverBg: dark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)",
      text: dark ? "#F5F5F7" : "#1C1C1E",
      secondary: "#8E8E93",
      border: dark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
      radius: "16px",
      blur: "blur(30px)",
    },
    solid: {
      bg: dark ? "#111827" : "#F1F5F9",
      itemBg: "transparent",
      hoverBg: dark ? "rgba(0,240,255,0.06)" : "rgba(0,240,255,0.08)",
      text: dark ? "#E2E8F0" : "#0F172A",
      secondary: "#64748B",
      border: dark ? "#1E293B" : "#E2E8F0",
      radius: "8px",
      blur: "none",
    },
    pastel: {
      bg: dark ? "#242131" : "#F0EBF4",
      itemBg: "transparent",
      hoverBg: dark ? "rgba(155,139,180,0.1)" : "rgba(184,169,201,0.12)",
      text: dark ? "#E0DCE8" : "#2D2B3A",
      secondary: dark ? "#9B93A8" : "#7B7490",
      border: dark ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.04)",
      radius: "20px",
      blur: "none",
    },
    liquid: {
      bg: dark ? "#080E12" : "#F2FCF9",
      itemBg: "transparent",
      hoverBg: dark ? "rgba(168,240,224,0.06)" : "rgba(168,240,224,0.08)",
      text: dark ? "#E8F4F0" : "#0A2E24",
      secondary: dark ? "#7BA89A" : "#5C8A7C",
      border: dark ? "rgba(168,240,224,0.1)" : "rgba(168,240,224,0.2)",
      radius: "20px",
      blur: "blur(40px) saturate(180%)",
    },
    ethereal: {
      bg: dark ? "#141218" : "#FDFBFA",
      itemBg: "transparent",
      hoverBg: dark ? "rgba(240,196,168,0.06)" : "rgba(232,160,128,0.06)",
      text: dark ? "#F0EBF2" : "#2A2030",
      secondary: dark ? "#A89EB0" : "#9A8EA0",
      border: "transparent",
      radius: "24px",
      blur: "none",
    },
  } as const;

  const s = styles[variant as keyof typeof styles] ?? styles.glass;

  return (
    <div
      className="overflow-hidden"
      style={{
        background: s.bg,
        borderRadius: s.radius,
        border: `1px solid ${s.border}`,
        backdropFilter: s.blur !== "none" ? s.blur : undefined,
      }}
    >
      <div className="px-4 pt-3 pb-2">
        <span style={{ color: s.secondary, fontSize: 11, fontWeight: 600, letterSpacing: "0.05em", textTransform: "uppercase" }}>
          {title}
        </span>
      </div>
      {items.map((item, i) => (
        <motion.div
          key={item.label}
          onHoverStart={() => setHoveredIdx(i)}
          onHoverEnd={() => setHoveredIdx(null)}
          className="flex items-center gap-3 px-4 py-2.5 cursor-pointer transition-colors"
          style={{ background: hoveredIdx === i ? s.hoverBg : s.itemBg }}
        >
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
            style={{ background: `${item.color}18` }}
          >
            <item.icon size={16} color={item.color} strokeWidth={1.5} />
          </div>
          <div className="flex-1 min-w-0">
            <span style={{ color: s.text, fontSize: 13, fontWeight: 500 }} className="block truncate">
              {item.label}
            </span>
            {item.desc && (
              <span style={{ color: s.secondary, fontSize: 11 }} className="block truncate">{item.desc}</span>
            )}
          </div>
          {item.badge && (
            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold" style={{ background: `${item.color}20`, color: item.color }}>
              {item.badge}
            </span>
          )}
          <ChevronRight size={14} color={s.secondary} strokeWidth={1.5} />
        </motion.div>
      ))}
    </div>
  );
}

const SETTINGS_ITEMS: MenuItemData[] = [
  { icon: Shield, label: "Приватность", desc: "Sealed Sender, OHTTP", color: "#10B981" },
  { icon: Bell, label: "Уведомления", color: "#F59E0B" },
  { icon: Palette, label: "Оформление", desc: "Темы, акценты, фон", color: "#8B5CF6" },
  { icon: Database, label: "Хранилище", desc: "2.4 GB из 5 GB", color: "#00F0FF", badge: "48%" },
  { icon: HardDrive, label: "Бэкапы", color: "#6366F1" },
];

const BOT_ITEMS: MenuItemData[] = [
  { icon: Bot, label: "NovaFather", desc: "Управление ботами", color: "#00F0FF" },
  { icon: Code, label: "Bot API", desc: "Документация v2.1", color: "#10B981", badge: "NEW" },
  { icon: Webhook, label: "Webhook", desc: "3 активных хука", color: "#F59E0B" },
  { icon: MessageSquare, label: "Команды", desc: "/help, /status, /create", color: "#6366F1" },
  { icon: Sparkles, label: "AI Модели", desc: "GPT-4, Claude", color: "#EC4899", badge: "BETA" },
];

export function MenuBlocks({ theme, concept }: { theme: Theme; concept: Concept }) {
  const variants = getVariants(concept);
  return (
    <div className={`grid grid-cols-1 ${variants.length > 1 ? "md:grid-cols-2" : ""} gap-4`}>
      {variants.map((v) => (
        <div key={v} className="space-y-4">
          <MenuCard title={`Настройки — ${variantLabel(v)}`} items={SETTINGS_ITEMS} theme={theme} variant={v} />
          <MenuCard title={`NovaFather — ${variantLabel(v)}`} items={BOT_ITEMS} theme={theme} variant={v} />
        </div>
      ))}
    </div>
  );
}
