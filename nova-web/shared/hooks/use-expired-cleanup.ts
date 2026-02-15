"use client";

import { useEffect } from "react";
import { useChatStore } from "@shared/stores/chat-store";

const CLEANUP_INTERVAL_MS = 30_000;

export function useExpiredCleanup() {
  const cleanExpired = useChatStore((s) => s.cleanExpired);

  useEffect(() => {
    const id = setInterval(() => {
      cleanExpired();
    }, CLEANUP_INTERVAL_MS);
    return () => clearInterval(id);
  }, [cleanExpired]);
}
