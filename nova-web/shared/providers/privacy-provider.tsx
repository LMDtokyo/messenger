"use client";

import type { ReactNode } from "react";
import { clsx } from "clsx";
import { usePrivacyOverlay } from "@shared/hooks/use-privacy-overlay";
import { usePanic } from "@shared/hooks/use-panic";
import { useSettingsStore } from "@shared/stores/settings-store";
import { Icon } from "@shared/ui/icon";
import { Shield } from "lucide-react";

export function PrivacyProvider({ children }: { children: ReactNode }) {
  const overlayEnabled = useSettingsStore((s) => s.privacyOverlayEnabled);
  const isHidden = usePrivacyOverlay(overlayEnabled);
  usePanic();

  return (
    <>
      <div className={clsx(isHidden && "privacy-blur", "transition-[filter] duration-100")}>
        {children}
      </div>

      {isHidden && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-nova-black/95">
          <Icon icon={Shield} size={48} className="text-nova-cyan mb-4" />
          <p className="text-text-primary text-lg font-medium">Koto is locked</p>
          <p className="text-text-secondary text-sm mt-1">
            Return to this tab to continue
          </p>
        </div>
      )}
    </>
  );
}
