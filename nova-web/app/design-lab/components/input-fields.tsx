"use client";

import { useState } from "react";
import {
  Send, Paperclip, Smile, Mic, Search, Eye, EyeOff, AtSign,
} from "lucide-react";
import type { Theme, Concept } from "../mock-data";
import { getVariants, variantLabel } from "../mock-data";

interface InputStyle {
  bg: string; surface: string; inputBg: string; text: string;
  placeholder: string; accent: string; border: string; radius: number;
}

const STYLES: Record<string, Record<Theme, InputStyle>> = {
  glass: {
    dark: { bg: "rgba(28,28,30,0.7)", surface: "rgba(255,255,255,0.04)", inputBg: "rgba(255,255,255,0.06)", text: "#F5F5F7", placeholder: "#636366", accent: "#007AFF", border: "rgba(255,255,255,0.08)", radius: 16 },
    light: { bg: "rgba(255,255,255,0.8)", surface: "rgba(0,0,0,0.03)", inputBg: "rgba(0,0,0,0.04)", text: "#1C1C1E", placeholder: "#8E8E93", accent: "#007AFF", border: "rgba(0,0,0,0.06)", radius: 16 },
  },
  solid: {
    dark: { bg: "#111827", surface: "#1E293B", inputBg: "#0F172A", text: "#E2E8F0", placeholder: "#475569", accent: "#00F0FF", border: "#1E293B", radius: 8 },
    light: { bg: "#F1F5F9", surface: "#E2E8F0", inputBg: "#FFFFFF", text: "#0F172A", placeholder: "#94A3B8", accent: "#0891B2", border: "#E2E8F0", radius: 8 },
  },
  pastel: {
    dark: { bg: "#242131", surface: "#2D2840", inputBg: "#1A1822", text: "#E0DCE8", placeholder: "#6B6380", accent: "#9B8BB4", border: "rgba(255,255,255,0.05)", radius: 20 },
    light: { bg: "#F0EBF4", surface: "#E8E1EE", inputBg: "#FFFFFF", text: "#2D2B3A", placeholder: "#A89CB8", accent: "#B8A9C9", border: "rgba(0,0,0,0.04)", radius: 20 },
  },
  liquid: {
    dark: { bg: "#080E12", surface: "rgba(168,240,224,0.03)", inputBg: "rgba(168,240,224,0.04)", text: "#E8F4F0", placeholder: "#4A7568", accent: "#A8F0E0", border: "rgba(168,240,224,0.1)", radius: 20 },
    light: { bg: "#F2FCF9", surface: "rgba(168,240,224,0.06)", inputBg: "#FFFFFF", text: "#0A2E24", placeholder: "#8AAFA4", accent: "#2EC49A", border: "rgba(168,240,224,0.2)", radius: 20 },
  },
  ethereal: {
    dark: { bg: "#141218", surface: "#1C1920", inputBg: "#1C1920", text: "#F0EBF2", placeholder: "#6E6478", accent: "#F0C4A8", border: "transparent", radius: 24 },
    light: { bg: "#FDFBFA", surface: "#F8F5F2", inputBg: "#FFFFFF", text: "#2A2030", placeholder: "#C0B8C8", accent: "#E8A080", border: "transparent", radius: 24 },
  },
};

function MessageComposer({ variant, theme }: { variant: string; theme: Theme }) {
  const s = STYLES[variant][theme];
  return (
    <div className="space-y-2">
      <span style={{ color: s.placeholder, fontSize: 10, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>
        Composer
      </span>
      <div className="flex items-end gap-2 p-2" style={{ background: s.bg, borderRadius: s.radius, border: `1px solid ${s.border}` }}>
        <button className="p-2 rounded-lg transition-colors" style={{ color: s.placeholder }}>
          <Paperclip size={18} strokeWidth={1.5} />
        </button>
        <div className="flex-1 relative">
          <div
            className="w-full px-3.5 py-2.5 text-sm"
            style={{
              background: s.inputBg, borderRadius: s.radius - 4,
              border: `1px solid ${s.border}`, color: s.text, minHeight: 40,
            }}
          >
            <span style={{ color: s.placeholder }}>Написать сообщение...</span>
          </div>
        </div>
        <button className="p-2 rounded-lg" style={{ color: s.placeholder }}>
          <Smile size={18} strokeWidth={1.5} />
        </button>
        <button
          className="p-2.5 rounded-xl flex items-center justify-center"
          style={{ background: s.accent }}
        >
          <Send size={16} color="#fff" strokeWidth={2} />
        </button>
      </div>
    </div>
  );
}

function TextInput({ variant, theme }: { variant: string; theme: Theme }) {
  const s = STYLES[variant][theme];
  return (
    <div className="space-y-3">
      <span style={{ color: s.placeholder, fontSize: 10, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>
        Text Inputs
      </span>
      <div className="space-y-2">
        <div>
          <label style={{ color: s.text, fontSize: 12, fontWeight: 500 }} className="block mb-1">
            Имя пользователя
          </label>
          <div
            className="flex items-center gap-2 px-3.5 py-2.5"
            style={{ background: s.inputBg, borderRadius: s.radius - 4, border: `1px solid ${s.border}` }}
          >
            <AtSign size={14} color={s.placeholder} />
            <span style={{ color: s.text, fontSize: 13 }}>alice_nova</span>
          </div>
        </div>
        <div>
          <label style={{ color: s.text, fontSize: 12, fontWeight: 500 }} className="block mb-1">
            Поиск
          </label>
          <div
            className="flex items-center gap-2 px-3.5 py-2.5"
            style={{ background: s.inputBg, borderRadius: s.radius - 4, border: `1px solid ${s.border}` }}
          >
            <Search size={14} color={s.placeholder} />
            <span style={{ color: s.placeholder, fontSize: 13 }}>Поиск по отпечатку, имени...</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function SeedPhraseInput({ variant, theme }: { variant: string; theme: Theme }) {
  const s = STYLES[variant][theme];
  const [visible, setVisible] = useState(false);
  const words = ["canyon", "silk", "orbit", "method", "dawn", "puzzle", "grid", "echo", "frost", "noble", "drift", "vast"];

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span style={{ color: s.placeholder, fontSize: 10, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>
          Seed Phrase
        </span>
        <button onClick={() => setVisible(!visible)} className="p-1 rounded" style={{ color: s.placeholder }}>
          {visible ? <EyeOff size={14} /> : <Eye size={14} />}
        </button>
      </div>
      <div
        className="grid grid-cols-3 gap-1.5 p-3"
        style={{ background: s.bg, borderRadius: s.radius, border: `1px solid ${s.border}` }}
      >
        {words.map((word, i) => (
          <div
            key={i}
            className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg"
            style={{ background: s.inputBg, border: `1px solid ${s.border}` }}
          >
            <span style={{ color: s.placeholder, fontSize: 10, fontWeight: 600, minWidth: 14 }}>{i + 1}</span>
            <span style={{ color: s.text, fontSize: 12, fontFamily: "monospace", filter: visible ? "none" : "blur(4px)", userSelect: visible ? "text" : "none" }}>
              {word}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function VoiceButton({ variant, theme }: { variant: string; theme: Theme }) {
  const s = STYLES[variant][theme];
  return (
    <div className="space-y-2">
      <span style={{ color: s.placeholder, fontSize: 10, fontWeight: 600, textTransform: "uppercase", letterSpacing: "0.05em" }}>
        Voice Record
      </span>
      <div
        className="flex items-center gap-3 px-4 py-3"
        style={{ background: s.bg, borderRadius: s.radius, border: `1px solid ${s.border}` }}
      >
        <button className="w-10 h-10 rounded-full flex items-center justify-center" style={{ background: "#EF4444" }}>
          <Mic size={18} color="#fff" />
        </button>
        <div className="flex-1">
          <div className="flex gap-0.5 items-center h-6">
            {Array.from({ length: 24 }).map((_, i) => (
              <div
                key={i}
                className="w-1 rounded-full"
                style={{
                  height: `${20 + Math.sin(i * 0.8) * 60 + Math.random() * 20}%`,
                  background: s.accent, opacity: 0.6 + Math.random() * 0.4,
                }}
              />
            ))}
          </div>
        </div>
        <span style={{ color: s.text, fontSize: 12, fontFamily: "monospace" }}>0:12</span>
        <button className="p-2 rounded-lg" style={{ background: s.surface }}>
          <Send size={14} color={s.accent} />
        </button>
      </div>
    </div>
  );
}

function InputShowcase({ variant, theme }: { variant: string; theme: Theme }) {
  return (
    <div className="space-y-4">
      <MessageComposer variant={variant} theme={theme} />
      <TextInput variant={variant} theme={theme} />
      <SeedPhraseInput variant={variant} theme={theme} />
      <VoiceButton variant={variant} theme={theme} />
    </div>
  );
}

export function InputFields({ theme, concept }: { theme: Theme; concept: Concept }) {
  const variants = getVariants(concept);
  return (
    <div className={`grid grid-cols-1 ${variants.length > 1 ? "md:grid-cols-3" : ""} gap-6`}>
      {variants.map((v) => (
        <div key={v}>
          <p className="text-xs text-neutral-500 mb-3 font-medium">{variantLabel(v)}</p>
          <InputShowcase variant={v} theme={theme} />
        </div>
      ))}
    </div>
  );
}
