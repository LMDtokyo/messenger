"use client";

import { useThemeStore } from "@shared/stores/theme-store";
import { THEME_PRESETS, ACCENT_PRESETS } from "@shared/config/themes";
import { Icon } from "@shared/ui/icon";
import { Palette, Sun, Circle, Square, Sliders } from "lucide-react";
import { ThemeSelector } from "./theme-selector";
import { AccentPicker } from "./accent-picker";
import { GeometrySlider } from "./geometry-slider";
import { BubbleStylePicker } from "./bubble-style-picker";
import { BackgroundPicker } from "./background-picker";
import { ThemePreview } from "./theme-preview";

export function AppearanceSection() {
  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Icon icon={Palette} size={16} className="text-text-secondary" />
        <h2 className="text-sm font-semibold text-text-primary uppercase tracking-wider">
          Внешний вид
        </h2>
      </div>

      <ThemePreview />

      <Section title="Тема" icon={Sun}>
        <ThemeSelector />
      </Section>

      <Section title="Акцентный цвет" icon={Circle}>
        <AccentPicker />
      </Section>

      <Section title="Геометрия UI" icon={Sliders}>
        <GeometrySlider />
      </Section>

      <Section title="Стиль сообщений" icon={Square}>
        <BubbleStylePicker />
      </Section>

      <Section title="Фон чата" icon={Palette}>
        <BackgroundPicker />
      </Section>
    </div>
  );
}

function Section({
  title,
  icon: SectionIcon,
  children,
}: {
  title: string;
  icon: typeof Palette;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="flex items-center gap-2 mb-3">
        <Icon icon={SectionIcon} size={14} className="text-text-secondary" />
        <span className="text-xs font-medium text-text-secondary">{title}</span>
      </div>
      {children}
    </div>
  );
}
