"use client";

import { SectionHeading } from "@shared/ui/section-heading";
import { Key } from "lucide-react";

export function SeedPhraseSection() {
  return (
    <div>
      <SectionHeading title="Фраза восстановления" icon={Key} />

      <div className="surface p-4">
        <p className="text-xs text-text-disabled">
          Фраза восстановления была показана только при создании аккаунта.
          Она не хранится в приложении в целях безопасности.
        </p>
        <p className="text-xs text-text-disabled mt-2">
          Если вы не сохранили фразу — доступ к аккаунту может быть утерян.
        </p>
      </div>
    </div>
  );
}
