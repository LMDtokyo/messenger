"use client";

import { useSettingsStore } from "@shared/stores/settings-store";
import { Icon } from "@shared/ui/icon";
import { SectionHeading } from "@shared/ui/section-heading";
import { Globe } from "lucide-react";

const OHTTP_RELAYS = [
  { id: "default", label: "По умолчанию (Авто)", description: "Ближайший relay-узел" },
  { id: "eu", label: "Европа", description: "Франкфурт, DE" },
  { id: "us", label: "Северная Америка", description: "Ашберн, US" },
  { id: "asia", label: "Азия-Тихий океан", description: "Токио, JP" },
] as const;

export function RelaySection() {
  const { ohttpRelay, setOhttpRelay } = useSettingsStore();

  return (
    <div>
      <SectionHeading title="OHTTP Relay" icon={Globe} />

      <div className="surface p-4">
        <span className="text-xs text-text-disabled block mb-3">
          Маршрутизирует запросы через прокси для сокрытия IP-адреса
        </span>

        <div className="space-y-1.5">
          {OHTTP_RELAYS.map((relay) => (
            <button
              key={relay.id}
              onClick={() => setOhttpRelay(relay.id)}
              className={`w-full flex items-center gap-3 p-3 rounded text-left transition-colors ${
                ohttpRelay === relay.id
                  ? "bg-[var(--accent-color)]/10 border border-[var(--accent-color)]/30"
                  : "surface-elevated hover:bg-[var(--bg-tertiary)]/80"
              }`}
            >
              <div
                className={`w-3 h-3 rounded-full border-2 shrink-0 ${
                  ohttpRelay === relay.id
                    ? "border-[var(--accent-color)] bg-[var(--accent-color)]"
                    : "border-nova-smoke"
                }`}
              />
              <div>
                <span className="text-xs text-text-primary block">{relay.label}</span>
                <span className="text-xs text-text-disabled">{relay.description}</span>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
