"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  Shield, Copy, Check, MessageSquare, Users, Bot,
  Fingerprint, Star, Lock, Calendar, ExternalLink,
} from "lucide-react";
import type { Theme, Concept } from "../mock-data";
import { getVariants, variantLabel } from "../mock-data";

const SPRING = { type: "spring" as const, stiffness: 400, damping: 30 };

interface ProfileStyle {
  bg: string; surface: string; text: string; secondary: string;
  accent: string; border: string; radius: number;
}

const STYLES: Record<string, Record<Theme, ProfileStyle>> = {
  glass: {
    dark: { bg: "rgba(28,28,30,0.7)", surface: "rgba(255,255,255,0.04)", text: "#F5F5F7", secondary: "#8E8E93", accent: "#007AFF", border: "rgba(255,255,255,0.08)", radius: 16 },
    light: { bg: "rgba(255,255,255,0.8)", surface: "rgba(0,0,0,0.03)", text: "#1C1C1E", secondary: "#8E8E93", accent: "#007AFF", border: "rgba(0,0,0,0.06)", radius: 16 },
  },
  solid: {
    dark: { bg: "#111827", surface: "#1E293B", text: "#E2E8F0", secondary: "#64748B", accent: "#00F0FF", border: "#1E293B", radius: 8 },
    light: { bg: "#F1F5F9", surface: "#E2E8F0", text: "#0F172A", secondary: "#64748B", accent: "#0891B2", border: "#E2E8F0", radius: 8 },
  },
  pastel: {
    dark: { bg: "#242131", surface: "#2D2840", text: "#E0DCE8", secondary: "#9B93A8", accent: "#9B8BB4", border: "rgba(255,255,255,0.05)", radius: 20 },
    light: { bg: "#F0EBF4", surface: "#E8E1EE", text: "#2D2B3A", secondary: "#7B7490", accent: "#B8A9C9", border: "rgba(0,0,0,0.04)", radius: 20 },
  },
  liquid: {
    dark: { bg: "#080E12", surface: "rgba(168,240,224,0.03)", text: "#E8F4F0", secondary: "#7BA89A", accent: "#A8F0E0", border: "rgba(168,240,224,0.1)", radius: 20 },
    light: { bg: "#F2FCF9", surface: "rgba(168,240,224,0.06)", text: "#0A2E24", secondary: "#5C8A7C", accent: "#2EC49A", border: "rgba(168,240,224,0.2)", radius: 20 },
  },
  ethereal: {
    dark: { bg: "#141218", surface: "#1C1920", text: "#F0EBF2", secondary: "#A89EB0", accent: "#F0C4A8", border: "transparent", radius: 24 },
    light: { bg: "#FDFBFA", surface: "#F8F5F2", text: "#2A2030", secondary: "#9A8EA0", accent: "#E8A080", border: "transparent", radius: 24 },
  },
};

function CopyButton({ text, s }: { text: string; s: ProfileStyle }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
      className="p-1.5 rounded-lg transition-colors"
      style={{ background: s.surface }}
    >
      {copied ? <Check size={12} color={s.accent} /> : <Copy size={12} color={s.secondary} />}
    </button>
  );
}

function UserProfile({ variant, theme }: { variant: string; theme: Theme }) {
  const s = STYLES[variant][theme];
  const fp = "a1b2c3d4e5f6789012345678abcdef01";

  return (
    <div style={{ background: s.bg, borderRadius: s.radius, border: `1px solid ${s.border}`, overflow: "hidden" }}>
      <div className="h-20 relative" style={{ background: `linear-gradient(135deg, #6366F1, #8B5CF6)` }}>
        <div className="absolute -bottom-8 left-5">
          <div
            className="flex items-center justify-center text-white font-bold"
            style={{
              width: 64, height: 64, borderRadius: s.radius,
              background: "linear-gradient(145deg, #6366F199, #6366F1DD)",
              fontSize: 22, border: `3px solid ${s.bg}`,
            }}
          >
            AL
          </div>
        </div>
      </div>

      <div className="pt-12 px-5 pb-5 space-y-4">
        <div>
          <div className="flex items-center gap-2">
            <span style={{ color: s.text, fontSize: 16, fontWeight: 600 }}>Alice</span>
            <Shield size={14} color="#10B981" />
          </div>
          <div className="flex items-center gap-1.5 mt-1">
            <Fingerprint size={11} color={s.secondary} />
            <span style={{ color: s.secondary, fontSize: 11, fontFamily: "monospace" }}>
              {fp.slice(0, 8)}...{fp.slice(-8)}
            </span>
            <CopyButton text={fp} s={s} />
          </div>
        </div>

        <div className="flex gap-3">
          {[
            { icon: MessageSquare, label: "142", desc: "Сообщения" },
            { icon: Users, label: "8", desc: "Контакты" },
            { icon: Star, label: "4.8", desc: "Репутация" },
          ].map((stat) => (
            <div
              key={stat.desc}
              className="flex-1 flex flex-col items-center py-2.5 rounded-lg"
              style={{ background: s.surface }}
            >
              <stat.icon size={14} color={s.accent} />
              <span style={{ color: s.text, fontSize: 14, fontWeight: 600, marginTop: 2 }}>{stat.label}</span>
              <span style={{ color: s.secondary, fontSize: 10 }}>{stat.desc}</span>
            </div>
          ))}
        </div>

        <div className="space-y-2">
          {[
            { icon: Lock, label: "E2E Encryption", value: "Signal Protocol" },
            { icon: Calendar, label: "Присоединился", value: "Фев 2026" },
          ].map((item) => (
            <div key={item.label} className="flex items-center justify-between py-2 px-3 rounded-lg" style={{ background: s.surface }}>
              <div className="flex items-center gap-2">
                <item.icon size={13} color={s.secondary} />
                <span style={{ color: s.secondary, fontSize: 12 }}>{item.label}</span>
              </div>
              <span style={{ color: s.text, fontSize: 12, fontWeight: 500 }}>{item.value}</span>
            </div>
          ))}
        </div>

        <motion.button
          whileTap={{ scale: 0.97 }}
          transition={SPRING}
          className="w-full py-2.5 rounded-lg text-white text-sm font-medium"
          style={{ background: s.accent }}
        >
          Написать сообщение
        </motion.button>
      </div>
    </div>
  );
}

function BotProfile({ variant, theme }: { variant: string; theme: Theme }) {
  const s = STYLES[variant][theme];

  return (
    <div style={{ background: s.bg, borderRadius: s.radius, border: `1px solid ${s.border}` }} className="p-5 space-y-4">
      <div className="flex items-center gap-3">
        <div
          className="flex items-center justify-center shrink-0"
          style={{
            width: 48, height: 48, borderRadius: s.radius * 0.8,
            background: "linear-gradient(145deg, #00F0FF99, #00F0FFDD)",
          }}
        >
          <Bot size={22} color="#fff" />
        </div>
        <div>
          <div className="flex items-center gap-2">
            <span style={{ color: s.text, fontSize: 15, fontWeight: 600 }}>NovaFather</span>
            <span className="px-1.5 py-0.5 text-[9px] font-bold rounded" style={{ background: `${s.accent}20`, color: s.accent }}>
              BOT
            </span>
          </div>
          <span style={{ color: s.secondary, fontSize: 12 }}>Управление ботами и API</span>
        </div>
      </div>

      <p style={{ color: s.secondary, fontSize: 12, lineHeight: 1.5 }}>
        Официальный бот для создания и управления ботами в Koto. Поддерживает Webhook и Long Polling.
      </p>

      <div className="space-y-1.5">
        <span style={{ color: s.secondary, fontSize: 10, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>
          Команды
        </span>
        {[
          { cmd: "/newbot", desc: "Создать нового бота" },
          { cmd: "/token", desc: "Получить API токен" },
          { cmd: "/setwebhook", desc: "Установить webhook URL" },
          { cmd: "/stats", desc: "Статистика бота" },
        ].map((c) => (
          <div key={c.cmd} className="flex items-center gap-2 py-1.5 px-3 rounded-lg" style={{ background: s.surface }}>
            <span style={{ color: s.accent, fontSize: 12, fontFamily: "monospace", fontWeight: 600 }}>{c.cmd}</span>
            <span style={{ color: s.secondary, fontSize: 11 }}>— {c.desc}</span>
          </div>
        ))}
      </div>

      <div className="flex gap-2">
        <motion.button
          whileTap={{ scale: 0.97 }}
          transition={SPRING}
          className="flex-1 py-2 rounded-lg text-white text-sm font-medium"
          style={{ background: s.accent }}
        >
          Запустить
        </motion.button>
        <motion.button
          whileTap={{ scale: 0.97 }}
          transition={SPRING}
          className="flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-sm"
          style={{ background: s.surface, color: s.text }}
        >
          <ExternalLink size={13} />
          Docs
        </motion.button>
      </div>
    </div>
  );
}

export function ProfileCards({ theme, concept }: { theme: Theme; concept: Concept }) {
  const variants = getVariants(concept);
  return (
    <div className={`grid grid-cols-1 ${variants.length > 1 ? "md:grid-cols-2 lg:grid-cols-3" : ""} gap-4`}>
      {variants.map((v) => (
        <div key={`user-${v}`} className="space-y-4">
          <p className="text-xs text-neutral-500 font-medium">{variantLabel(v)} — Профиль</p>
          <UserProfile variant={v} theme={theme} />
        </div>
      ))}
      {variants.map((v) => (
        <div key={`bot-${v}`} className="space-y-4">
          <p className="text-xs text-neutral-500 font-medium">{variantLabel(v)} — Бот</p>
          <BotProfile variant={v} theme={theme} />
        </div>
      ))}
    </div>
  );
}
