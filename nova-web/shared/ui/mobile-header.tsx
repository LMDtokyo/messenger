"use client";

import { Icon } from "@shared/ui/icon";
import { Menu } from "lucide-react";
import { useMobileNavStore } from "@shared/stores/mobile-nav-store";

interface MobileHeaderProps {
  title: string;
  action?: React.ReactNode;
}

export function MobileHeader({ title, action }: MobileHeaderProps) {
  const openSidebar = useMobileNavStore((s) => s.openSidebar);

  return (
    <header
      className="h-14 px-4 flex items-center gap-3 shrink-0"
      style={{ boxShadow: "0 1px 0 var(--border-primary)" }}
    >
      <button
        onClick={openSidebar}
        className="p-2 rounded hover:bg-[var(--bg-tertiary)] transition-colors md:hidden min-w-[44px] min-h-[44px] flex items-center justify-center"
      >
        <Icon icon={Menu} size={20} className="text-text-secondary" />
      </button>
      <span className="text-sm font-medium text-text-primary flex-1">{title}</span>
      {action}
    </header>
  );
}
