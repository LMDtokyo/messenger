"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useMobileNavStore } from "@shared/stores/mobile-nav-store";

export function useBackSwipe(fallback: string) {
  const router = useRouter();
  const sidebarOpen = useMobileNavStore((s) => s.sidebarOpen);

  useEffect(() => {
    if (typeof window === "undefined" || window.innerWidth >= 768) return;

    let startX = 0;
    let startY = 0;

    function onStart(e: TouchEvent) {
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
    }

    function onEnd(e: TouchEvent) {
      if (sidebarOpen) return;
      const deltaX = e.changedTouches[0].clientX - startX;
      const deltaY = Math.abs(e.changedTouches[0].clientY - startY);
      if (startX < 25 && deltaX > 100 && deltaY < deltaX * 0.5) {
        router.push(fallback);
      }
    }

    document.addEventListener("touchstart", onStart, { passive: true });
    document.addEventListener("touchend", onEnd, { passive: true });
    return () => {
      document.removeEventListener("touchstart", onStart);
      document.removeEventListener("touchend", onEnd);
    };
  }, [router, fallback, sidebarOpen]);
}
