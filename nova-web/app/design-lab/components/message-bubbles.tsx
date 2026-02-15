"use client";

import { Check, CheckCheck, Reply, Image, Lock, Paperclip } from "lucide-react";
import type { Theme, Concept } from "../mock-data";
import { getVariants, variantLabel } from "../mock-data";

interface MsgStyle {
  bg: string; outBg: string; inBg: string; text: string; secondary: string;
  accent: string; systemBg: string; border: string; radius: number; replyBg: string;
}

const STYLES: Record<string, Record<Theme, MsgStyle>> = {
  glass: {
    dark: {
      bg: "#000000", outBg: "rgba(0,122,255,0.85)", inBg: "rgba(44,44,46,0.8)",
      text: "#F5F5F7", secondary: "rgba(255,255,255,0.5)", accent: "#007AFF",
      systemBg: "rgba(255,255,255,0.06)", border: "rgba(255,255,255,0.06)",
      radius: 18, replyBg: "rgba(255,255,255,0.08)",
    },
    light: {
      bg: "#FFFFFF", outBg: "#007AFF", inBg: "#E9E9EB",
      text: "#1C1C1E", secondary: "rgba(0,0,0,0.4)", accent: "#007AFF",
      systemBg: "rgba(0,0,0,0.04)", border: "rgba(0,0,0,0.06)",
      radius: 18, replyBg: "rgba(0,0,0,0.04)",
    },
  },
  solid: {
    dark: {
      bg: "#0A0E1A", outBg: "rgba(0,240,255,0.12)", inBg: "#151B2E",
      text: "#E2E8F0", secondary: "#64748B", accent: "#00F0FF",
      systemBg: "rgba(255,255,255,0.03)", border: "#1E293B",
      radius: 12, replyBg: "rgba(0,240,255,0.06)",
    },
    light: {
      bg: "#F8FAFC", outBg: "#E0F7FA", inBg: "#F1F5F9",
      text: "#0F172A", secondary: "#64748B", accent: "#0891B2",
      systemBg: "rgba(0,0,0,0.03)", border: "#E2E8F0",
      radius: 12, replyBg: "rgba(0,0,0,0.04)",
    },
  },
  pastel: {
    dark: {
      bg: "#1A1822", outBg: "rgba(155,139,180,0.2)", inBg: "#242131",
      text: "#E0DCE8", secondary: "#9B93A8", accent: "#9B8BB4",
      systemBg: "rgba(255,255,255,0.03)", border: "rgba(255,255,255,0.05)",
      radius: 20, replyBg: "rgba(155,139,180,0.1)",
    },
    light: {
      bg: "#FAF7F5", outBg: "#E8E1EE", inBg: "#F0EBF4",
      text: "#2D2B3A", secondary: "#7B7490", accent: "#B8A9C9",
      systemBg: "rgba(0,0,0,0.02)", border: "rgba(0,0,0,0.04)",
      radius: 20, replyBg: "rgba(0,0,0,0.03)",
    },
  },
  liquid: {
    dark: {
      bg: "#080E12", outBg: "rgba(168,240,224,0.12)", inBg: "rgba(232,223,245,0.06)",
      text: "#E8F4F0", secondary: "#7BA89A", accent: "#A8F0E0",
      systemBg: "rgba(168,240,224,0.04)", border: "rgba(168,240,224,0.08)",
      radius: 20, replyBg: "rgba(168,240,224,0.06)",
    },
    light: {
      bg: "#F2FCF9", outBg: "rgba(46,196,154,0.12)", inBg: "rgba(168,240,224,0.08)",
      text: "#0A2E24", secondary: "#5C8A7C", accent: "#2EC49A",
      systemBg: "rgba(46,196,154,0.05)", border: "rgba(168,240,224,0.15)",
      radius: 20, replyBg: "rgba(46,196,154,0.06)",
    },
  },
  ethereal: {
    dark: {
      bg: "#141218", outBg: "rgba(240,196,168,0.1)", inBg: "#1C1920",
      text: "#F0EBF2", secondary: "#A89EB0", accent: "#F0C4A8",
      systemBg: "rgba(240,196,168,0.04)", border: "transparent",
      radius: 24, replyBg: "rgba(240,196,168,0.06)",
    },
    light: {
      bg: "#FDFBFA", outBg: "rgba(232,160,128,0.1)", inBg: "#F8F5F2",
      text: "#2A2030", secondary: "#9A8EA0", accent: "#E8A080",
      systemBg: "rgba(232,160,128,0.04)", border: "transparent",
      radius: 24, replyBg: "rgba(232,160,128,0.06)",
    },
  },
};

function Bubble({ text, time, out, read, s, reply, media }: {
  text: string; time: string; out: boolean; read?: boolean;
  s: MsgStyle; reply?: { name: string; text: string }; media?: boolean;
}) {
  const isGlassOut = s.outBg.startsWith("rgba(0,122") || s.outBg === "#007AFF";
  const textColor = out && isGlassOut ? "#FFFFFF" : s.text;
  const timeColor = out && isGlassOut ? "rgba(255,255,255,0.6)" : s.secondary;

  return (
    <div className={`flex ${out ? "justify-end" : "justify-start"}`}>
      <div
        className="max-w-[75%] px-3.5 py-2"
        style={{
          background: out ? s.outBg : s.inBg,
          borderRadius: s.radius,
          border: out ? "none" : `1px solid ${s.border}`,
          borderBottomRightRadius: out ? 4 : s.radius,
          borderBottomLeftRadius: out ? s.radius : 4,
        }}
      >
        {reply && (
          <div
            className="px-2.5 py-1.5 mb-1.5 rounded-lg"
            style={{ background: s.replyBg, borderLeft: `2px solid ${s.accent}` }}
          >
            <span style={{ color: s.accent, fontSize: 11, fontWeight: 600 }}>{reply.name}</span>
            <span style={{ color: timeColor, fontSize: 11 }} className="block truncate">{reply.text}</span>
          </div>
        )}
        {media && (
          <div
            className="flex items-center justify-center mb-2 rounded-lg"
            style={{ background: s.replyBg, height: 120 }}
          >
            <Image size={24} color={s.secondary} strokeWidth={1.5} />
          </div>
        )}
        <p style={{ color: textColor, fontSize: 13, lineHeight: 1.45 }}>{text}</p>
        <div className={`flex items-center gap-1 mt-1 ${out ? "justify-end" : ""}`}>
          <span style={{ color: timeColor, fontSize: 10 }}>{time}</span>
          {out && (
            read
              ? <CheckCheck size={12} color={s.accent} />
              : <Check size={12} color={timeColor} />
          )}
        </div>
      </div>
    </div>
  );
}

function SystemMsg({ text, s }: { text: string; s: MsgStyle }) {
  return (
    <div className="flex justify-center">
      <div className="px-3 py-1 rounded-full" style={{ background: s.systemBg }}>
        <span style={{ color: s.secondary, fontSize: 11 }}>{text}</span>
      </div>
    </div>
  );
}

function ChatView({ variant, theme }: { variant: string; theme: Theme }) {
  const s = STYLES[variant][theme];
  return (
    <div
      className="p-4 space-y-3 overflow-hidden"
      style={{ background: s.bg, borderRadius: s.radius, border: `1px solid ${s.border}`, minHeight: 380 }}
    >
      <div className="flex items-center justify-center gap-1.5 mb-2">
        <Lock size={10} color={s.secondary} />
        <span style={{ color: s.secondary, fontSize: 10 }}>Сквозное шифрование</span>
      </div>

      <SystemMsg text="Сегодня" s={s} />

      <Bubble text="Привет! Как продвигается проект?" time="14:30" out={false} s={s} />
      <Bubble text="Отлично! Только что закончил протокол MLS для групп" time="14:31" out read s={s} />
      <Bubble
        text="Круто! А производительность как?"
        time="14:32" out={false} s={s}
        reply={{ name: "Вы", text: "...закончил протокол MLS для групп" }}
      />
      <Bubble text="3M PCU на кластере, latency < 50ms" time="14:33" out read s={s} />
      <Bubble text="" time="14:34" out={false} s={s} media />

      <SystemMsg text="Alice включила таймер удаления: 24ч" s={s} />

      <Bubble
        text="Отправил документацию. Проверь Sealed Sender — всё работает без утечек"
        time="14:35" out s={s}
      />
      <Bubble text="Получила, проверяю сейчас" time="14:36" out={false} s={s} />
    </div>
  );
}

export function MessageBubbles({ theme, concept }: { theme: Theme; concept: Concept }) {
  const variants = getVariants(concept);
  return (
    <div className={`grid grid-cols-1 ${variants.length > 1 ? "md:grid-cols-3" : ""} gap-4`}>
      {variants.map((v) => (
        <div key={v}>
          <p className="text-xs text-neutral-500 mb-2 font-medium">{variantLabel(v)}</p>
          <ChatView variant={v} theme={theme} />
        </div>
      ))}
    </div>
  );
}
