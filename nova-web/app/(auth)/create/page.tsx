"use client";

import { useRouter } from "next/navigation";
import { useState, useCallback } from "react";
import { SeedGenerator } from "@features/auth/seed-generator";
import { useAuthStore } from "@shared/stores/auth-store";
import { useBackupStore } from "@shared/stores/backup-store";
import { deriveBackupKey } from "@shared/lib/backup-crypto";
import { ApiError } from "@shared/lib/api";

export default function CreateIdentityPage() {
  const router = useRouter();
  const register = useAuthStore((s) => s.register);
  const [error, setError] = useState<string | null>(null);

  const handleComplete = useCallback(
    async (words: string[]) => {
      const seedBytes = new TextEncoder().encode(words.join(" "));
      try {
        setError(null);
        await register(seedBytes);
        try {
          const backupKey = await deriveBackupKey(seedBytes);
          useBackupStore.getState().setBackupKey(backupKey);
        } catch { /* crypto.subtle unavailable on HTTP — skip backup key */ }
        router.push("/chat");
      } catch (err) {
        setError(err instanceof ApiError ? err.userMessage : "Ошибка регистрации");
      } finally {
        seedBytes.fill(0);
      }
    },
    [register, router]
  );

  return (
    <>
      <SeedGenerator onComplete={handleComplete} />
      {error && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 px-4 py-2 rounded bg-nova-red/20 border border-nova-red/40 text-nova-red text-sm">
          {error}
        </div>
      )}
    </>
  );
}
