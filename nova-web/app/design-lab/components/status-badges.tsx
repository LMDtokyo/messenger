"use client";

import { motion } from "framer-motion";
import {
  Shield, ShieldCheck, Star, Lock, Wifi, WifiOff,
  Bot, Crown, Zap, Eye, AlertTriangle,
} from "lucide-react";
import type { Theme } from "../mock-data";

interface BadgeStyle {
  bg: string; text: string; secondary: string; accent: string;
  border: string; surface: string; radius: number;
}

const STYLES: Record<Theme, BadgeStyle> = {
  dark: { bg: "#111827", text: "#E2E8F0", secondary: "#64748B", accent: "#00F0FF", border: "#1E293B", surface: "#1E293B", radius: 12 },
  light: { bg: "#F1F5F9", text: "#0F172A", secondary: "#64748B", accent: "#0891B2", border: "#E2E8F0", surface: "#E2E8F0", radius: 12 },
};

function Badge({ label, color, bg }: { label: string; color: string; bg: string }) {
  return (
    <span
      className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold"
      style={{ background: bg, color }}
    >
      {label}
    </span>
  );
}

function TypingDots({ color }: { color: string }) {
  return (
    <span className="inline-flex items-center gap-0.5">
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="w-1.5 h-1.5 rounded-full"
          style={{ background: color }}
          animate={{ opacity: [0.3, 1, 0.3], scale: [0.8, 1, 0.8] }}
          transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.2 }}
        />
      ))}
    </span>
  );
}

function OnlineIndicators({ s }: { s: BadgeStyle }) {
  const items = [
    { label: "В сети", color: "#10B981", icon: Wifi },
    { label: "Был(а) 5м назад", color: "#F59E0B", icon: null },
    { label: "Не в сети", color: "#EF4444", icon: WifiOff },
    { label: "печатает", color: s.accent, icon: null, typing: true },
  ];

  return (
    <div className="space-y-2">
      <span style={{ color: s.secondary, fontSize: 10, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>
        Статусы присутствия
      </span>
      <div className="flex flex-wrap gap-2">
        {items.map((item) => (
          <div
            key={item.label}
            className="flex items-center gap-2 px-3 py-2 rounded-lg"
            style={{ background: s.surface, border: `1px solid ${s.border}` }}
          >
            {item.icon && <item.icon size={12} color={item.color} />}
            {!item.icon && !item.typing && <span className="w-2 h-2 rounded-full" style={{ background: item.color }} />}
            {item.typing && <TypingDots color={item.color} />}
            <span style={{ color: s.text, fontSize: 12 }}>{item.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function ReputationBadges({ s }: { s: BadgeStyle }) {
  const levels = [
    { label: "Новичок", color: "#64748B", icon: Shield, bg: "#64748B20" },
    { label: "Проверенный", color: "#10B981", icon: ShieldCheck, bg: "#10B98120" },
    { label: "Надёжный", color: "#3B82F6", icon: Star, bg: "#3B82F620" },
    { label: "Ветеран", color: "#F59E0B", icon: Crown, bg: "#F59E0B20" },
    { label: "Легенда", color: "#8B5CF6", icon: Zap, bg: "#8B5CF620" },
    { label: "Бот", color: "#00F0FF", icon: Bot, bg: "#00F0FF20" },
  ];

  return (
    <div className="space-y-2">
      <span style={{ color: s.secondary, fontSize: 10, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>
        Уровни репутации
      </span>
      <div className="flex flex-wrap gap-2">
        {levels.map((lvl) => (
          <div
            key={lvl.label}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg"
            style={{ background: lvl.bg, border: `1px solid ${lvl.color}30` }}
          >
            <lvl.icon size={13} color={lvl.color} />
            <span style={{ color: lvl.color, fontSize: 11, fontWeight: 600 }}>{lvl.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function UnreadBadges({ s }: { s: BadgeStyle }) {
  return (
    <div className="space-y-2">
      <span style={{ color: s.secondary, fontSize: 10, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>
        Счётчики непрочитанных
      </span>
      <div className="flex items-center gap-3">
        {[1, 3, 12, 99, "99+"].map((n) => (
          <span
            key={String(n)}
            className="min-w-[22px] h-[22px] px-1.5 flex items-center justify-center rounded-full text-white text-[11px] font-bold"
            style={{ background: `linear-gradient(135deg, ${s.accent}, color-mix(in srgb, ${s.accent} 70%, #8B5CF6))` }}
          >
            {n}
          </span>
        ))}
        <span className="min-w-[22px] h-[22px] px-1.5 flex items-center justify-center rounded-full text-[11px] font-bold"
          style={{ background: s.surface, color: s.secondary }}
        >
          Muted
        </span>
      </div>
    </div>
  );
}

function TextBadges() {
  return (
    <div className="space-y-2">
      <span style={{ color: "#64748B", fontSize: 10, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>
        Текстовые бейджи
      </span>
      <div className="flex flex-wrap gap-2">
        <Badge label="NEW" color="#10B981" bg="#10B98120" />
        <Badge label="BETA" color="#EC4899" bg="#EC489920" />
        <Badge label="BOT" color="#00F0FF" bg="#00F0FF20" />
        <Badge label="ADMIN" color="#F59E0B" bg="#F59E0B20" />
        <Badge label="PRO" color="#8B5CF6" bg="#8B5CF620" />
        <Badge label="VERIFIED" color="#3B82F6" bg="#3B82F620" />
      </div>
    </div>
  );
}

function EncryptionIndicators({ s }: { s: BadgeStyle }) {
  const items = [
    { label: "E2E Encrypted", icon: Lock, color: "#10B981" },
    { label: "Signal Protocol", icon: ShieldCheck, color: "#3B82F6" },
    { label: "MLS Group", icon: Shield, color: "#8B5CF6" },
    { label: "Sealed Sender", icon: Eye, color: "#00F0FF" },
    { label: "Unverified Key", icon: AlertTriangle, color: "#F59E0B" },
  ];

  return (
    <div className="space-y-2">
      <span style={{ color: s.secondary, fontSize: 10, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>
        Шифрование и безопасность
      </span>
      <div className="flex flex-wrap gap-2">
        {items.map((item) => (
          <div
            key={item.label}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg"
            style={{ background: `${item.color}10`, border: `1px solid ${item.color}25` }}
          >
            <item.icon size={12} color={item.color} />
            <span style={{ color: item.color, fontSize: 11, fontWeight: 500 }}>{item.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function StatusBadges({ theme }: { theme: Theme }) {
  const s = STYLES[theme];

  return (
    <div
      className="p-6 space-y-6"
      style={{ background: s.bg, borderRadius: s.radius, border: `1px solid ${s.border}` }}
    >
      <OnlineIndicators s={s} />
      <ReputationBadges s={s} />
      <UnreadBadges s={s} />
      <TextBadges />
      <EncryptionIndicators s={s} />
    </div>
  );
}
