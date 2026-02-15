"use client";

import { useEffect, useCallback } from "react";
import { useSettingsStore } from "@shared/stores/settings-store";
import { DB_NAMES, PANIC_REDIRECT_URL } from "@shared/lib/constants";

interface PanicFlags {
  cleanMessages: boolean;
  cleanKeys: boolean;
  cleanMedia: boolean;
}

async function destroyData(flags: PanicFlags) {
  const { novaWs } = await import("@shared/lib/ws");
  const { cryptoBridge } = await import("@shared/workers/crypto-bridge");

  novaWs.disconnect();

  if (flags.cleanKeys) {
    await cryptoBridge.clearKeys().catch(() => {});
  }

  if (flags.cleanMessages) {
    const deletions = DB_NAMES.map((name) =>
      new Promise<void>((resolve) => {
        const req = indexedDB.deleteDatabase(name);
        req.onsuccess = () => resolve();
        req.onerror = () => resolve();
        req.onblocked = () => resolve();
      })
    );
    await Promise.all(deletions);
  }

  const cacheClean = caches.keys().then((names) =>
    Promise.all(names.map((n) => caches.delete(n)))
  ).catch(() => {});
  const swClean = navigator.serviceWorker
    ?.getRegistrations()
    .then((regs) => Promise.all(regs.map((r) => r.unregister())))
    .catch(() => {});
  await Promise.all([cacheClean, swClean]);

  localStorage.clear();
  sessionStorage.clear();
  document.cookie.split(";").forEach((c) => {
    const name = c.split("=")[0].trim();
    if (name) document.cookie = `${name}=;path=/;max-age=0`;
  });
}

export function usePanic() {
  const panic = useSettingsStore((s) => s.panic);

  const executePanic = useCallback(async () => {
    await destroyData(panic);
    window.location.replace(PANIC_REDIRECT_URL);
  }, [panic]);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === "X") {
        e.preventDefault();
        executePanic();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [executePanic]);

  return executePanic;
}
