"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { Icon } from "@shared/ui/icon";
import { MessageSquare, Search, Phone, Settings, User } from "lucide-react";
import { HAPTIC_SPRING } from "@shared/config/motion";

const NAV_ITEMS = [
  { href: "/chat", label: "Чаты", icon: MessageSquare },
  { href: "/search", label: "Поиск", icon: Search },
  { href: "/calls", label: "Звонки", icon: Phone },
  { href: "/settings", label: "Настройки", icon: Settings },
  { href: "/profile", label: "Профиль", icon: User },
] as const;

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      className="fixed bottom-3 left-4 right-4 z-30 md:hidden organic-glass"
      style={{
        paddingBottom: "max(0px, env(safe-area-inset-bottom))",
      }}
    >
      <div className="flex items-center justify-around h-14 relative">
        {NAV_ITEMS.map((item) => {
          const active = pathname.startsWith(item.href);
          return (
            <Link key={item.href} href={item.href}>
              <motion.div
                whileTap={{ scale: 0.88 }}
                transition={HAPTIC_SPRING}
                className="relative flex flex-col items-center justify-center gap-0.5
                           min-w-[44px] min-h-[44px] px-3 py-2"
              >
                {active && (
                  <motion.div
                    layoutId="organic-dock-glow"
                    className="absolute inset-0"
                    style={{
                      borderRadius: 12,
                      background: `radial-gradient(ellipse at 50% 40%, var(--accent-color-20), transparent 70%)`,
                      boxShadow: `0 4px 24px var(--accent-color-10)`,
                    }}
                    transition={{ type: "spring", stiffness: 350, damping: 28 }}
                  />
                )}
                <Icon
                  icon={item.icon}
                  size={20}
                  className="relative z-10"
                  style={{
                    color: active ? "var(--accent-color)" : "var(--text-disabled)",
                    strokeWidth: active ? 2 : 1.5,
                  }}
                />
                <span
                  className="relative z-10 text-[10px]"
                  style={{
                    color: active ? "var(--accent-color)" : "var(--text-disabled)",
                    fontWeight: active ? 600 : 400,
                  }}
                >
                  {item.label}
                </span>
              </motion.div>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
