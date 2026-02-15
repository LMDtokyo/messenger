"use client";

import Link from "next/link";
import { Icon } from "@shared/ui/icon";
import { User, Settings, AlertTriangle } from "lucide-react";

interface TabBarProps {
  collapsed?: boolean;
  onNav?: () => void;
  onPanic: () => void;
}

export function SidebarTabBar({ collapsed, onNav, onPanic }: TabBarProps) {
  if (collapsed) {
    return (
      <div className="shrink-0 p-2 flex flex-col items-center gap-1"
        style={{ borderTop: "1px solid var(--border-primary)" }}
      >
        <Link href="/profile" onClick={onNav}
          className="p-2 rounded-xl hover:bg-[var(--accent-color-10)] transition-colors">
          <Icon icon={User} size={18} className="text-text-secondary" />
        </Link>
        <Link href="/settings" onClick={onNav}
          className="p-2 rounded-xl hover:bg-[var(--accent-color-10)] transition-colors">
          <Icon icon={Settings} size={18} className="text-text-secondary" />
        </Link>
        <button onClick={onPanic}
          className="p-2 rounded-xl hover:bg-nova-red/10 transition-colors">
          <Icon icon={AlertTriangle} size={16} className="text-nova-red/70" />
        </button>
      </div>
    );
  }

  return (
    <div className="shrink-0 p-3">
      <div className="flex flex-col gap-0.5 p-1.5 rounded-xl"
        style={{ background: "var(--bg-tertiary)" }}
      >
        <Link
          href="/profile"
          onClick={onNav}
          className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm text-text-secondary
                     hover:bg-[var(--accent-color-10)] transition-colors"
        >
          <Icon icon={User} size={16} />
          Профиль
        </Link>
        <Link
          href="/settings"
          onClick={onNav}
          className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm text-text-secondary
                     hover:bg-[var(--accent-color-10)] transition-colors"
        >
          <Icon icon={Settings} size={16} />
          Настройки
        </Link>
        <button
          onClick={onPanic}
          className="flex items-center gap-2 px-3 py-2 rounded-xl text-sm
                     text-nova-red hover:bg-nova-red/10 transition-colors w-full"
        >
          <Icon icon={AlertTriangle} size={16} />
          Экстренный выход
        </button>
      </div>
    </div>
  );
}
