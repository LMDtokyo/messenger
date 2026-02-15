"use client";

import type { ReactNode } from "react";
import { useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useMobileNavStore } from "@shared/stores/mobile-nav-store";
import { useSwipe } from "@shared/hooks/use-swipe";
import { BottomNav } from "@shared/ui/bottom-nav";
import { AudioPlayerBar } from "@features/chat/audio-player-bar";
import { ORGANIC_SPRING } from "@shared/config/motion";

interface AppShellProps {
  sidebar: ReactNode;
  children: ReactNode;
}

export function AppShell({ sidebar, children }: AppShellProps) {
  const { sidebarOpen, sidebarCollapsed, openSidebar, closeSidebar } = useMobileNavStore();

  useSwipe({
    onSwipeRight: useCallback(() => openSidebar(), [openSidebar]),
    onSwipeLeft: useCallback(() => {
      if (sidebarOpen) closeSidebar();
    }, [sidebarOpen, closeSidebar]),
  });

  return (
    <>
      <div className="flex-1 flex overflow-hidden bg-[var(--bg-primary)]">
        <aside
          className={`hidden md:flex shrink-0 flex-col overflow-hidden relative z-10
                      sidebar-glass
                      transition-[width] duration-300 ease-out ${
                        sidebarCollapsed ? "w-sidebar-collapsed" : "w-sidebar"
                      }`}
        >
          {sidebar}
        </aside>

        <AnimatePresence>
          {sidebarOpen && (
            <motion.div
              key="mobile-sidebar"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-40 md:hidden"
            >
              <div
                className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                onClick={closeSidebar}
              />
              <motion.aside
                initial={{ x: "-100%" }}
                animate={{ x: 0 }}
                exit={{ x: "-100%" }}
                transition={ORGANIC_SPRING}
                className="absolute inset-y-0 left-0 z-50 w-sidebar flex flex-col overflow-hidden
                           rounded-r-3xl"
                style={{
                  background: "var(--bg-secondary)",
                  backdropFilter: "blur(40px) saturate(180%)",
                  WebkitBackdropFilter: "blur(40px) saturate(180%)",
                  boxShadow: "var(--shadow-lg)",
                }}
              >
                {sidebar}
              </motion.aside>
            </motion.div>
          )}
        </AnimatePresence>

        <main className="flex-1 flex flex-col overflow-hidden bg-[var(--bg-primary)] pb-20 md:pb-0">
          <div className="flex-1 flex overflow-hidden">{children}</div>
          <AudioPlayerBar />
        </main>
      </div>

      <BottomNav />
    </>
  );
}
