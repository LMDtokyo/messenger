"use client";

import { useEffect } from "react";
import { useAuthStore } from "@shared/stores/auth-store";
import { useReputationStore } from "@shared/stores/reputation-store";
import { Icon } from "@shared/ui/icon";
import { SectionHeading } from "@shared/ui/section-heading";
import { Zap, ShieldCheck, Activity } from "lucide-react";

const LEVEL_LABELS: Record<string, { text: string; color: string }> = {
  newcomer: { text: "Новичок", color: "text-text-secondary" },
  trusted: { text: "Доверенный", color: "text-nova-mint" },
  veteran: { text: "Ветеран", color: "text-[var(--accent-color)]" },
};

export function ProfileReputation() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const { credits, level, proofsGenerated, initialize } = useReputationStore();

  useEffect(() => {
    if (isAuthenticated) initialize();
  }, [isAuthenticated, initialize]);

  const levelCfg = LEVEL_LABELS[level];

  return (
    <div>
      <SectionHeading title="ZKP Репутация" icon={ShieldCheck} />

      <div className="surface p-4">
        <div className="grid grid-cols-3 gap-4">
          <div className="flex flex-col items-center text-center">
            <div className="w-10 h-10 rounded-full bg-nova-amber/10 flex items-center justify-center mb-2">
              <Icon icon={Zap} size={18} className="text-nova-amber" />
            </div>
            <span className="text-lg font-semibold text-text-primary font-mono">
              {credits}
            </span>
            <span className="text-xs text-text-disabled">Кредиты</span>
          </div>

          <div className="flex flex-col items-center text-center">
            <div className="w-10 h-10 rounded-full bg-nova-mint/10 flex items-center justify-center mb-2">
              <Icon icon={ShieldCheck} size={18} className="text-nova-mint" />
            </div>
            <span className={`text-sm font-semibold ${levelCfg.color}`}>
              {levelCfg.text}
            </span>
            <span className="text-xs text-text-disabled">Уровень</span>
          </div>

          <div className="flex flex-col items-center text-center">
            <div className="w-10 h-10 rounded-full bg-[var(--accent-color)]/10 flex items-center justify-center mb-2">
              <Icon icon={Activity} size={18} className="text-[var(--accent-color)]" />
            </div>
            <span className="text-lg font-semibold text-text-primary font-mono">
              {proofsGenerated}
            </span>
            <span className="text-xs text-text-disabled">Доказательств</span>
          </div>
        </div>

        <div className="mt-4 pt-3" style={{ boxShadow: "0 -1px 0 var(--border-primary)" }}>
          <span className="text-xs text-text-disabled block">
            ZKP-кредиты расходуются на анти-спам верификацию. Чем больше кредитов,
            тем выше доверие сети к вашему аккаунту.
          </span>
        </div>
      </div>
    </div>
  );
}
