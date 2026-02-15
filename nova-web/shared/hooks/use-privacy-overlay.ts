"use client";

import { useEffect, useState } from "react";

export function usePrivacyOverlay(enabled = true) {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    if (!enabled) return;

    function handleVisibility() {
      setHidden(document.visibilityState === "hidden");
    }

    function handleBlur() {
      setHidden(true);
    }

    function handleFocus() {
      setHidden(false);
    }

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("blur", handleBlur);
    window.addEventListener("focus", handleFocus);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("blur", handleBlur);
      window.removeEventListener("focus", handleFocus);
    };
  }, [enabled]);

  return hidden;
}
