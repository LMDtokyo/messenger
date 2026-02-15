"use client";

import { useEffect, useRef } from "react";

const CHECK_INTERVAL_MS = 3 * 60 * 1000;

const CURRENT_BUILD_ID = process.env.NEXT_BUILD_ID ?? "";

async function fetchRemoteBuildId(): Promise<string | null> {
  try {
    const res = await fetch("/api/version", { cache: "no-store" });
    if (!res.ok) return null;
    const data = await res.json();
    return data.buildId ?? null;
  } catch {
    return null;
  }
}

async function isBuildStale(): Promise<boolean> {
  if (!CURRENT_BUILD_ID) return false;

  const remote = await fetchRemoteBuildId();
  if (remote && remote !== "unknown" && remote !== CURRENT_BUILD_ID) return true;

  try {
    const res = await fetch(`/_next/static/${CURRENT_BUILD_ID}/_buildManifest.js`, {
      method: "HEAD",
      cache: "no-store",
    });
    if (res.status === 404) return true;
  } catch {}

  return false;
}

export function useVersionCheck() {
  const reloading = useRef(false);

  useEffect(() => {
    if (!CURRENT_BUILD_ID) return;

    const timer = setInterval(async () => {
      if (reloading.current) return;
      const stale = await isBuildStale();
      if (!stale) return;
      reloading.current = true;
      window.location.reload();
    }, CHECK_INTERVAL_MS);

    return () => clearInterval(timer);
  }, []);
}
