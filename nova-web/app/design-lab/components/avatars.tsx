"use client";

import { Bot, Users, Shield } from "lucide-react";
import type { Theme, Concept } from "../mock-data";
import { getVariants } from "../mock-data";

interface AvatarDemoProps {
  initials: string;
  color: string;
  size: number;
  radius: number;
  online?: boolean;
  bot?: boolean;
  group?: boolean;
  verified?: boolean;
  bgColor: string;
  dotColor: string;
  borderColor: string;
}

function DemoAvatar({ initials, color, size, radius, online, bot, group, verified, bgColor, dotColor, borderColor }: AvatarDemoProps) {
  return (
    <div className="relative inline-flex" style={{ width: size, height: size }}>
      <div
        className="flex items-center justify-center text-white font-semibold shrink-0"
        style={{
          width: size, height: size, borderRadius: radius,
          background: `linear-gradient(145deg, ${color}99, ${color}DD)`,
          fontSize: size * 0.32,
        }}
      >
        {group ? <Users size={size * 0.4} color="#fff" /> : initials}
      </div>
      {online && (
        <span
          className="absolute -bottom-0.5 -right-0.5"
          style={{
            width: size * 0.26, height: size * 0.26, borderRadius: 999,
            background: dotColor, border: `2.5px solid ${borderColor}`,
          }}
        />
      )}
      {bot && (
        <span
          className="absolute -bottom-0.5 -right-0.5 flex items-center justify-center"
          style={{
            width: size * 0.3, height: size * 0.3, borderRadius: size * 0.1,
            background: color, border: `2px solid ${borderColor}`,
          }}
        >
          <Bot size={size * 0.16} color="#fff" />
        </span>
      )}
      {verified && (
        <span
          className="absolute -top-0.5 -right-0.5 flex items-center justify-center"
          style={{
            width: size * 0.3, height: size * 0.3, borderRadius: 999,
            background: "#10B981", border: `2px solid ${borderColor}`,
          }}
        >
          <Shield size={size * 0.14} color="#fff" />
        </span>
      )}
    </div>
  );
}

function GroupStack({ colors, size, radius, borderColor }: {
  colors: string[]; size: number; radius: number; borderColor: string;
}) {
  return (
    <div className="flex items-center" style={{ paddingLeft: (colors.length - 1) * size * 0.3 }}>
      {colors.map((c, i) => (
        <div
          key={i}
          className="flex items-center justify-center text-white font-semibold"
          style={{
            width: size, height: size, borderRadius: radius,
            background: `linear-gradient(145deg, ${c}99, ${c}DD)`,
            fontSize: size * 0.3, border: `2px solid ${borderColor}`,
            marginLeft: i === 0 ? -(colors.length - 1) * size * 0.3 : -size * 0.3,
            zIndex: colors.length - i,
            position: "relative",
          }}
        >
          {String.fromCharCode(65 + i)}
        </div>
      ))}
    </div>
  );
}

const STYLES = {
  glass: {
    dark: { bg: "#1C1C1E", border: "rgba(255,255,255,0.08)", text: "#F5F5F7", sec: "#8E8E93", dot: "#34C759", avatarBorder: "#1C1C1E" },
    light: { bg: "#FFFFFF", border: "rgba(0,0,0,0.06)", text: "#1C1C1E", sec: "#8E8E93", dot: "#34C759", avatarBorder: "#FFFFFF" },
  },
  solid: {
    dark: { bg: "#111827", border: "#1E293B", text: "#E2E8F0", sec: "#64748B", dot: "#10B981", avatarBorder: "#111827" },
    light: { bg: "#F1F5F9", border: "#E2E8F0", text: "#0F172A", sec: "#64748B", dot: "#10B981", avatarBorder: "#F1F5F9" },
  },
  pastel: {
    dark: { bg: "#242131", border: "rgba(255,255,255,0.05)", text: "#E0DCE8", sec: "#9B93A8", dot: "#5BA88F", avatarBorder: "#242131" },
    light: { bg: "#F0EBF4", border: "rgba(0,0,0,0.04)", text: "#2D2B3A", sec: "#7B7490", dot: "#A8D8C8", avatarBorder: "#F0EBF4" },
  },
  liquid: {
    dark: { bg: "#080E12", border: "rgba(168,240,224,0.1)", text: "#E8F4F0", sec: "#7BA89A", dot: "#A8F0E0", avatarBorder: "#080E12" },
    light: { bg: "#F2FCF9", border: "rgba(168,240,224,0.2)", text: "#0A2E24", sec: "#5C8A7C", dot: "#2EC49A", avatarBorder: "#F2FCF9" },
  },
  ethereal: {
    dark: { bg: "#141218", border: "transparent", text: "#F0EBF2", sec: "#A89EB0", dot: "#F0C4A8", avatarBorder: "#141218" },
    light: { bg: "#FDFBFA", border: "transparent", text: "#2A2030", sec: "#9A8EA0", dot: "#E8A080", avatarBorder: "#FDFBFA" },
  },
};

function AvatarShowcase({ variant, theme }: { variant: string; theme: Theme }) {
  const s = STYLES[variant as keyof typeof STYLES][theme];
  const radiusMap: Record<string, number> = { glass: 0.22, solid: 0.18, pastel: 0.35, liquid: 0.28, ethereal: 0.38 };
  const r = radiusMap[variant] ?? 0.22;

  return (
    <div
      className="p-5 space-y-5"
      style={{ background: s.bg, borderRadius: 12, border: `1px solid ${s.border}` }}
    >
      <span style={{ color: s.sec, fontSize: 11, fontWeight: 600, letterSpacing: "0.05em", textTransform: "uppercase" }}>
        {variant}
      </span>

      <div>
        <p style={{ color: s.sec, fontSize: 11, marginBottom: 8 }}>Размеры</p>
        <div className="flex items-end gap-4">
          {[28, 36, 44, 56, 72].map((sz) => (
            <DemoAvatar key={sz} initials="AL" color="#6366F1" size={sz} radius={sz * r}
              bgColor={s.bg} dotColor={s.dot} borderColor={s.avatarBorder} />
          ))}
        </div>
      </div>

      <div>
        <p style={{ color: s.sec, fontSize: 11, marginBottom: 8 }}>Статусы и бейджи</p>
        <div className="flex items-center gap-5">
          <div className="flex flex-col items-center gap-1">
            <DemoAvatar initials="AL" color="#6366F1" size={48} radius={48 * r} online
              bgColor={s.bg} dotColor={s.dot} borderColor={s.avatarBorder} />
            <span style={{ color: s.sec, fontSize: 10 }}>Online</span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <DemoAvatar initials="NF" color="#00F0FF" size={48} radius={48 * r} bot
              bgColor={s.bg} dotColor={s.dot} borderColor={s.avatarBorder} />
            <span style={{ color: s.sec, fontSize: 10 }}>Bot</span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <DemoAvatar initials="DI" color="#EC4899" size={48} radius={48 * r} verified
              bgColor={s.bg} dotColor={s.dot} borderColor={s.avatarBorder} />
            <span style={{ color: s.sec, fontSize: 10 }}>Verified</span>
          </div>
          <div className="flex flex-col items-center gap-1">
            <DemoAvatar initials="" color="#F59E0B" size={48} radius={48 * r} group
              bgColor={s.bg} dotColor={s.dot} borderColor={s.avatarBorder} />
            <span style={{ color: s.sec, fontSize: 10 }}>Group</span>
          </div>
        </div>
      </div>

      <div>
        <p style={{ color: s.sec, fontSize: 11, marginBottom: 8 }}>Стек группы</p>
        <div className="flex items-center gap-6">
          <GroupStack colors={["#6366F1", "#10B981", "#F59E0B"]} size={36} radius={36 * r} borderColor={s.avatarBorder} />
          <GroupStack colors={["#EC4899", "#8B5CF6", "#00F0FF", "#10B981"]} size={32} radius={32 * r} borderColor={s.avatarBorder} />
        </div>
      </div>
    </div>
  );
}

export function Avatars({ theme, concept }: { theme: Theme; concept: Concept }) {
  const variants = getVariants(concept);
  return (
    <div className={`grid grid-cols-1 ${variants.length > 1 ? "md:grid-cols-3" : ""} gap-4`}>
      {variants.map((v) => (
        <AvatarShowcase key={v} variant={v} theme={theme} />
      ))}
    </div>
  );
}
