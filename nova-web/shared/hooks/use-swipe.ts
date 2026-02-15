"use client";

import { useEffect, useRef } from "react";

interface UseSwipeOptions {
  onSwipeRight?: () => void;
  onSwipeLeft?: () => void;
  edgeThreshold?: number;
  minDelta?: number;
}

export function useSwipe({
  onSwipeRight,
  onSwipeLeft,
  edgeThreshold = 30,
  minDelta = 80,
}: UseSwipeOptions) {
  const startX = useRef(0);
  const startY = useRef(0);

  useEffect(() => {
    function handleTouchStart(e: TouchEvent) {
      startX.current = e.touches[0].clientX;
      startY.current = e.touches[0].clientY;
    }

    function handleTouchEnd(e: TouchEvent) {
      const endX = e.changedTouches[0].clientX;
      const endY = e.changedTouches[0].clientY;
      const deltaX = endX - startX.current;
      const deltaY = Math.abs(endY - startY.current);

      if (deltaY > Math.abs(deltaX) * 0.5) return;

      if (deltaX > minDelta && startX.current < edgeThreshold && onSwipeRight) {
        onSwipeRight();
      }

      if (deltaX < -minDelta && onSwipeLeft) {
        onSwipeLeft();
      }
    }

    document.addEventListener("touchstart", handleTouchStart, { passive: true });
    document.addEventListener("touchend", handleTouchEnd, { passive: true });

    return () => {
      document.removeEventListener("touchstart", handleTouchStart);
      document.removeEventListener("touchend", handleTouchEnd);
    };
  }, [onSwipeRight, onSwipeLeft, edgeThreshold, minDelta]);
}
