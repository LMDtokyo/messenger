"use client";

import type { ReactNode } from "react";
import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Icon } from "@shared/ui/icon";
import { ArrowLeft, Menu, Palette, Shield, HardDrive, Bell } from "lucide-react";
import { useMobileNavStore } from "@shared/stores/mobile-nav-store";
import { useBackSwipe } from "@shared/hooks/use-back-swipe";

const CATEGORIES = [
  { href: "/settings/appearance", label: "Внешний вид", icon: Palette },
  { href: "/settings/privacy", label: "Приватность", icon: Shield },
  { href: "/settings/storage", label: "Данные и хранилище", icon: HardDrive },
  { href: "/settings/notifications", label: "Уведомления", icon: Bell },
] as const;

export default function SettingsLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const openSidebar = useMobileNavStore((s) => s.openSidebar);
  const isIndex = pathname === "/settings";
  const activeCategory = CATEGORIES.find((c) => pathname.startsWith(c.href));

  useBackSwipe(isIndex ? "/chat" : "/settings");

  useEffect(() => {
    if (isIndex && window.innerWidth >= 768) {
      router.replace("/settings/appearance");
    }
  }, [isIndex, router]);

  return (
    <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
      <nav
        className="hidden md:flex w-[200px] shrink-0 flex-col overflow-y-auto bg-[var(--bg-secondary)]"
        style={{ boxShadow: "1px 0 0 var(--border-primary)" }}
      >
        <div className="h-14 px-3 flex items-center gap-2 shrink-0">
          <Link
            href="/chat"
            className="p-1.5 rounded hover:bg-[var(--bg-tertiary)] transition-colors"
          >
            <Icon icon={ArrowLeft} size={18} className="text-text-secondary" />
          </Link>
          <span className="text-sm font-medium text-text-primary">Настройки</span>
        </div>

        <div className="flex-1 px-2 py-1 space-y-0.5">
          {CATEGORIES.map((cat) => {
            const active = pathname.startsWith(cat.href);
            return (
              <Link
                key={cat.href}
                href={cat.href}
                className={`flex items-center gap-2.5 px-3 min-h-[44px] rounded text-sm transition-colors ${
                  active
                    ? "bg-[var(--bg-tertiary)]/60 text-text-primary"
                    : "text-text-secondary hover:bg-[var(--bg-tertiary)]/30 hover:text-text-primary"
                }`}
              >
                <Icon icon={cat.icon} size={16} />
                {cat.label}
              </Link>
            );
          })}
        </div>
      </nav>

      {isIndex ? (
        <div className="flex flex-col flex-1 overflow-hidden md:hidden">
          <header
            className="h-14 px-4 flex items-center gap-3 shrink-0"
            style={{ boxShadow: "0 1px 0 var(--border-primary)" }}
          >
            <button
              onClick={openSidebar}
              className="p-2 rounded hover:bg-[var(--bg-tertiary)] transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center"
            >
              <Icon icon={Menu} size={20} className="text-text-secondary" />
            </button>
            <span className="text-sm font-medium text-text-primary">Настройки</span>
          </header>
          <div className="flex-1 overflow-y-auto px-4 py-4">
            {children}
          </div>
        </div>
      ) : (
        <div className="flex flex-col flex-1 overflow-hidden md:hidden">
          <header
            className="h-14 px-4 flex items-center gap-3 shrink-0"
            style={{ boxShadow: "0 1px 0 var(--border-primary)" }}
          >
            <Link
              href="/settings"
              className="p-2 rounded hover:bg-[var(--bg-tertiary)] transition-colors min-w-[44px] min-h-[44px] flex items-center justify-center"
            >
              <Icon icon={ArrowLeft} size={20} className="text-text-secondary" />
            </Link>
            {activeCategory && (
              <>
                <Icon icon={activeCategory.icon} size={16} className="text-[var(--accent-color)]" />
                <span className="text-sm font-medium text-text-primary">
                  {activeCategory.label}
                </span>
              </>
            )}
          </header>
          <div className="flex-1 overflow-y-auto px-4 py-4">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={pathname}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.15 }}
              >
                {children}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>
      )}

      <div className="hidden md:block flex-1 overflow-y-auto px-6 py-6">
        <div className="max-w-2xl mx-auto">
          {!isIndex && (
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={pathname}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.15 }}
              >
                {children}
              </motion.div>
            </AnimatePresence>
          )}
        </div>
      </div>
    </div>
  );
}
