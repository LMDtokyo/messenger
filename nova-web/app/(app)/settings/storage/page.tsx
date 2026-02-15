"use client";

import { RelaySection } from "@features/settings/relay-section";
import { CacheSection } from "@features/settings/cache-section";
import { ExportSection } from "@features/settings/export-section";
import { BackupSection } from "@features/settings/backup-section";

export default function StoragePage() {
  return (
    <div className="space-y-6">
      <h2 className="text-sm font-semibold text-text-primary uppercase tracking-wider">
        Данные и хранилище
      </h2>
      <RelaySection />
      <CacheSection />
      <BackupSection />
      <ExportSection />
    </div>
  );
}
