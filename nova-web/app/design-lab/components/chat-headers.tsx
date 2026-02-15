"use client";

import {
  ArrowLeft, Phone, Video, Search, MoreVertical,
  Shield, Bot, Users, Lock, Pin,
} from "lucide-react";
import type { Theme, Concept } from "../mock-data";
import { getVariants, variantLabel } from "../mock-data";

interface HeaderStyle {
  bg: string; text: string; secondary: string; accent: string;
  border: string; radius: number; iconBg: string;
}

const STYLES: Record<string, Record<Theme, HeaderStyle>> = {
  glass: {
    dark: { bg: "rgba(28,28,30,0.75)", text: "#F5F5F7", secondary: "#8E8E93", accent: "#007AFF", border: "rgba(255,255,255,0.08)", radius: 16, iconBg: "rgba(255,255,255,0.06)" },
    light: { bg: "rgba(255,255,255,0.85)", text: "#1C1C1E", secondary: "#8E8E93", accent: "#007AFF", border: "rgba(0,0,0,0.06)", radius: 16, iconBg: "rgba(0,0,0,0.04)" },
  },
  solid: {
    dark: { bg: "#111827", text: "#E2E8F0", secondary: "#64748B", accent: "#00F0FF", border: "#1E293B", radius: 8, iconBg: "#1E293B" },
    light: { bg: "#F1F5F9", text: "#0F172A", secondary: "#64748B", accent: "#0891B2", border: "#E2E8F0", radius: 8, iconBg: "#E2E8F0" },
  },
  pastel: {
    dark: { bg: "#242131", text: "#E0DCE8", secondary: "#9B93A8", accent: "#9B8BB4", border: "rgba(255,255,255,0.05)", radius: 20, iconBg: "#2D2840" },
    light: { bg: "#F0EBF4", text: "#2D2B3A", secondary: "#7B7490", accent: "#B8A9C9", border: "rgba(0,0,0,0.04)", radius: 20, iconBg: "#E8E1EE" },
  },
  liquid: {
    dark: { bg: "#080E12", text: "#E8F4F0", secondary: "#7BA89A", accent: "#A8F0E0", border: "rgba(168,240,224,0.1)", radius: 20, iconBg: "rgba(168,240,224,0.06)" },
    light: { bg: "#F2FCF9", text: "#0A2E24", secondary: "#5C8A7C", accent: "#2EC49A", border: "rgba(168,240,224,0.2)", radius: 20, iconBg: "rgba(168,240,224,0.08)" },
  },
  ethereal: {
    dark: { bg: "#141218", text: "#F0EBF2", secondary: "#A89EB0", accent: "#F0C4A8", border: "transparent", radius: 24, iconBg: "#1C1920" },
    light: { bg: "#FDFBFA", text: "#2A2030", secondary: "#9A8EA0", accent: "#E8A080", border: "transparent", radius: 24, iconBg: "#F8F5F2" },
  },
};

function Avatar({ initials, color, size, radius }: { initials: string; color: string; size: number; radius: number }) {
  return (
    <div
      className="flex items-center justify-center text-white font-semibold shrink-0"
      style={{
        width: size, height: size, borderRadius: radius,
        background: `linear-gradient(145deg, ${color}99, ${color}DD)`,
        fontSize: size * 0.32,
      }}
    >
      {initials}
    </div>
  );
}

function IconBtn({ icon: Ic, s }: { icon: typeof Phone; s: HeaderStyle }) {
  return (
    <button
      className="w-8 h-8 flex items-center justify-center rounded-lg transition-colors"
      style={{ background: s.iconBg }}
    >
      <Ic size={16} color={s.secondary} strokeWidth={1.5} />
    </button>
  );
}

function UserChatHeader({ variant, theme }: { variant: string; theme: Theme }) {
  const s = STYLES[variant][theme];
  const r = variant === "pastel" ? 0.35 : variant === "glass" ? 0.22 : 0.18;

  return (
    <div
      className="flex items-center gap-3 px-4 py-3"
      style={{ background: s.bg, borderRadius: s.radius, border: `1px solid ${s.border}` }}
    >
      <ArrowLeft size={20} color={s.accent} strokeWidth={1.5} className="cursor-pointer shrink-0" />
      <Avatar initials="AL" color="#6366F1" size={40} radius={40 * r} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <span style={{ color: s.text, fontSize: 14, fontWeight: 600 }} className="truncate">Alice</span>
          <Shield size={12} color="#10B981" />
        </div>
        <div className="flex items-center gap-1">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
          <span style={{ color: s.secondary, fontSize: 11 }}>в сети</span>
        </div>
      </div>
      <div className="flex items-center gap-1.5">
        <IconBtn icon={Phone} s={s} />
        <IconBtn icon={Video} s={s} />
        <IconBtn icon={MoreVertical} s={s} />
      </div>
    </div>
  );
}

function GroupChatHeader({ variant, theme }: { variant: string; theme: Theme }) {
  const s = STYLES[variant][theme];

  return (
    <div
      className="flex items-center gap-3 px-4 py-3"
      style={{ background: s.bg, borderRadius: s.radius, border: `1px solid ${s.border}` }}
    >
      <ArrowLeft size={20} color={s.accent} strokeWidth={1.5} className="cursor-pointer shrink-0" />
      <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
        style={{ background: `linear-gradient(145deg, #F59E0B99, #F59E0BDD)` }}>
        <Users size={18} color="#fff" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <span style={{ color: s.text, fontSize: 14, fontWeight: 600 }} className="truncate">Crypto Group</span>
          <Lock size={11} color={s.accent} />
        </div>
        <span style={{ color: s.secondary, fontSize: 11 }}>12 участников, 4 в сети</span>
      </div>
      <div className="flex items-center gap-1.5">
        <IconBtn icon={Pin} s={s} />
        <IconBtn icon={Search} s={s} />
        <IconBtn icon={MoreVertical} s={s} />
      </div>
    </div>
  );
}

function BotChatHeader({ variant, theme }: { variant: string; theme: Theme }) {
  const s = STYLES[variant][theme];

  return (
    <div
      className="flex items-center gap-3 px-4 py-3"
      style={{ background: s.bg, borderRadius: s.radius, border: `1px solid ${s.border}` }}
    >
      <ArrowLeft size={20} color={s.accent} strokeWidth={1.5} className="cursor-pointer shrink-0" />
      <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
        style={{ background: `linear-gradient(145deg, #00F0FF99, #00F0FFDD)` }}>
        <Bot size={18} color="#fff" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5">
          <span style={{ color: s.text, fontSize: 14, fontWeight: 600 }} className="truncate">NovaFather</span>
          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold" style={{ background: `${s.accent}20`, color: s.accent }}>
            BOT
          </span>
        </div>
        <span style={{ color: s.secondary, fontSize: 11 }}>Управление ботами</span>
      </div>
      <div className="flex items-center gap-1.5">
        <IconBtn icon={Search} s={s} />
        <IconBtn icon={MoreVertical} s={s} />
      </div>
    </div>
  );
}

function HeaderColumn({ variant, theme }: { variant: string; theme: Theme }) {
  return (
    <div className="space-y-3">
      <UserChatHeader variant={variant} theme={theme} />
      <GroupChatHeader variant={variant} theme={theme} />
      <BotChatHeader variant={variant} theme={theme} />
    </div>
  );
}

export function ChatHeaders({ theme, concept }: { theme: Theme; concept: Concept }) {
  const variants = getVariants(concept);
  return (
    <div className={`grid grid-cols-1 ${variants.length > 1 ? "md:grid-cols-3" : ""} gap-4`}>
      {variants.map((v) => (
        <div key={v}>
          <p className="text-xs text-neutral-500 mb-2 font-medium">{variantLabel(v)}</p>
          <HeaderColumn variant={v} theme={theme} />
        </div>
      ))}
    </div>
  );
}
