"use client";

import { SeedPhraseSection } from "@features/settings/seed-phrase-section";
import { PanicSection } from "@features/settings/panic-section";
import { OverlaySection } from "@features/settings/overlay-section";
import { SessionsSection } from "@features/settings/sessions-section";
import { AutoDestructSection } from "@features/settings/auto-destruct-section";

export default function PrivacyPage() {
  return (
    <div className="space-y-6">
      <h2 className="text-sm font-semibold text-text-primary uppercase tracking-wider">
        Приватность и безопасность
      </h2>
      <SeedPhraseSection />
      <PanicSection />
      <OverlaySection />
      <SessionsSection />
      <AutoDestructSection />
    </div>
  );
}
