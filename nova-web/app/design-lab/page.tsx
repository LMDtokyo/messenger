"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Sun, Moon } from "lucide-react";
import type { Theme, Concept } from "./mock-data";
import { SidebarIosGlass } from "./components/sidebar-ios-glass";
import { SidebarCyberMuted } from "./components/sidebar-cyber-muted";
import { SidebarOrganicSoft } from "./components/sidebar-organic-soft";
import { SidebarLiquidGlass } from "./components/sidebar-liquid-glass";
import { SidebarNeoEthereal } from "./components/sidebar-neo-ethereal";
import { NavActionsFab, NavActionsHeader, NavActionsSearch } from "./components/nav-actions";
import { TabBarClassicIos, TabBarFloatingDock, TabBarDynamicIsland } from "./components/tab-bars";
import { MenuBlocks } from "./components/menu-blocks";
import { Avatars } from "./components/avatars";
import { ProfileCards } from "./components/profile-cards";
import { MessageBubbles } from "./components/message-bubbles";
import { InputFields } from "./components/input-fields";
import { ChatHeaders } from "./components/chat-headers";
import { StatusBadges } from "./components/status-badges";
import { Notifications } from "./components/notifications";
import { SmartSidebarHeaders } from "./components/smart-sidebar-header";
import { UltraSoftBottomBars } from "./components/ultra-soft-bottom-bar";
import { MotionPhysics } from "./components/motion-physics";

const CONCEPTS: { id: Concept; label: string }[] = [
  { id: "A", label: "iOS Glass" },
  { id: "B", label: "Cyber Muted" },
  { id: "C", label: "Organic Soft" },
  { id: "D", label: "Liquid Glass" },
  { id: "E", label: "Neo-Ethereal" },
  { id: "all", label: "Все" },
];

function ConceptToggle({ active, onChange }: { active: Concept; onChange: (c: Concept) => void }) {
  return (
    <div className="flex gap-0.5 p-1 rounded-xl bg-neutral-900/60 border border-white/5 flex-wrap">
      {CONCEPTS.map((c) => (
        <button
          key={c.id}
          onClick={() => onChange(c.id)}
          className="relative px-3 py-1.5 rounded-lg text-xs transition-colors"
          style={{ color: active === c.id ? "#fff" : "#888" }}
        >
          {active === c.id && (
            <motion.div
              layoutId="concept-pill"
              className="absolute inset-0 rounded-lg"
              style={{ background: "rgba(255,255,255,0.08)" }}
              transition={{ type: "spring", stiffness: 400, damping: 30 }}
            />
          )}
          <span className="relative z-10">{c.label}</span>
        </button>
      ))}
    </div>
  );
}

function ThemeToggle({ theme, onChange }: { theme: Theme; onChange: (t: Theme) => void }) {
  const dark = theme === "dark";
  return (
    <button
      onClick={() => onChange(dark ? "light" : "dark")}
      className="flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs transition-colors border"
      style={{
        background: dark ? "rgba(255,255,255,0.06)" : "rgba(0,0,0,0.04)",
        borderColor: dark ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.08)",
        color: dark ? "#E2E8F0" : "#1E293B",
      }}
    >
      {dark ? <Moon size={12} /> : <Sun size={12} />}
      {dark ? "Dark" : "Light"}
    </button>
  );
}

function Section({ title, desc, children }: { title: string; desc?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-lg font-semibold tracking-tight" style={{ color: "#94A3B8" }}>{title}</h2>
        {desc && <p className="text-xs mt-0.5" style={{ color: "#475569" }}>{desc}</p>}
      </div>
      {children}
    </section>
  );
}

const SIDEBAR_MAP = {
  A: { C: SidebarIosGlass, l: "iOS Glass" },
  B: { C: SidebarCyberMuted, l: "Cyber Muted" },
  C: { C: SidebarOrganicSoft, l: "Organic Soft" },
  D: { C: SidebarLiquidGlass, l: "Liquid Glass" },
  E: { C: SidebarNeoEthereal, l: "Neo-Ethereal" },
} as const;

function SidebarGrid({ concept, theme }: { concept: Concept; theme: Theme }) {
  if (concept === "all") {
    const entries = Object.entries(SIDEBAR_MAP) as [string, { C: React.FC<{ theme: Theme }>; l: string }][];
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-4">
        {entries.map(([key, { C: Comp, l }]) => (
          <div key={key}>
            <p className="text-xs text-neutral-500 mb-2 font-medium">{key} — {l}</p>
            <Comp theme={theme} />
          </div>
        ))}
      </div>
    );
  }
  const { C: Comp, l } = SIDEBAR_MAP[concept];
  return (
    <div className="max-w-sm">
      <p className="text-xs text-neutral-500 mb-2 font-medium">{l}</p>
      <Comp theme={theme} />
    </div>
  );
}

export default function DesignLabPage() {
  const [concept, setConcept] = useState<Concept>("all");
  const [theme, setTheme] = useState<Theme>("dark");

  return (
    <div
      className="min-h-screen transition-colors duration-300"
      style={{ background: theme === "dark" ? "#050505" : "#F8FAFC" }}
    >
      <div className="max-w-[1400px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-12">
        <header className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight" style={{ color: theme === "dark" ? "#F1F5F9" : "#0F172A" }}>
              Koto Design Lab
            </h1>
            <p className="text-sm mt-1" style={{ color: "#64748B" }}>5 стилей · Dark/Light · Motion Physics</p>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <ConceptToggle active={concept} onChange={setConcept} />
            <ThemeToggle theme={theme} onChange={setTheme} />
          </div>
        </header>

        <Section title="Motion & Physics" desc="Adaptive blur, haptic feedback, staggered entrance">
          <MotionPhysics theme={theme} />
        </Section>

        <Section title="Avatars" desc="Размеры, статусы, бейджи, стеки — 5 стилей">
          <Avatars theme={theme} concept={concept} />
        </Section>

        <Section title="Chat Headers" desc="Пользователь, группа, бот">
          <ChatHeaders theme={theme} concept={concept} />
        </Section>

        <Section title="Sidebar" desc="Полный список чатов с навигацией">
          <SidebarGrid concept={concept} theme={theme} />
        </Section>

        <Section title="Smart Sidebar Header" desc="Layout-expand поиск с вытеснением кнопок">
          <SmartSidebarHeaders theme={theme} />
        </Section>

        <Section title="Messages" desc="Входящие, исходящие, reply, медиа, системные">
          <MessageBubbles theme={theme} concept={concept} />
        </Section>

        <Section title="Input Fields" desc="Composer, текстовые поля, seed phrase, голосовые">
          <InputFields theme={theme} concept={concept} />
        </Section>

        <Section title="Profiles" desc="Карточки пользователей и ботов">
          <ProfileCards theme={theme} concept={concept} />
        </Section>

        <Section title="Status & Badges" desc="Присутствие, репутация, шифрование, счётчики">
          <StatusBadges theme={theme} />
        </Section>

        <Section title="Notifications" desc="Toast, push-карточки, inline-алерты">
          <Notifications theme={theme} />
        </Section>

        <Section title="Ultra-Soft Bottom Bars" desc="Liquid Drop + Ethereal Glow — переключите вкладки">
          <UltraSoftBottomBars theme={theme} />
        </Section>

        <Section title="Navigation Actions" desc="FAB, встроенная, spotlight поиск">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <p className="text-xs text-neutral-500 mb-2 font-medium">FAB (Floating)</p>
              <NavActionsFab theme={theme} />
            </div>
            <div>
              <p className="text-xs text-neutral-500 mb-2 font-medium">Header Embedded</p>
              <NavActionsHeader theme={theme} />
            </div>
            <div>
              <p className="text-xs text-neutral-500 mb-2 font-medium">Spotlight Search</p>
              <NavActionsSearch theme={theme} />
            </div>
          </div>
        </Section>

        <Section title="Tab Bars" desc="Classic iOS, Floating Dock, Dynamic Island">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <p className="text-xs text-neutral-500 mb-2 font-medium">Classic iOS</p>
              <TabBarClassicIos theme={theme} />
            </div>
            <div>
              <p className="text-xs text-neutral-500 mb-2 font-medium">Floating Dock</p>
              <TabBarFloatingDock theme={theme} />
            </div>
            <div>
              <p className="text-xs text-neutral-500 mb-2 font-medium">Dynamic Island</p>
              <TabBarDynamicIsland theme={theme} />
            </div>
          </div>
        </Section>

        <Section title="Menu Blocks" desc="Настройки и бот-меню — 5 стилей">
          <MenuBlocks theme={theme} concept={concept} />
        </Section>
      </div>
    </div>
  );
}
