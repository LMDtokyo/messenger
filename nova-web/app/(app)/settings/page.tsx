import Link from "next/link";
import { Icon } from "@shared/ui/icon";
import { Palette, Shield, HardDrive, Bell, ChevronRight } from "lucide-react";

const CATEGORIES = [
  { href: "/settings/appearance", label: "Внешний вид", desc: "Тема, цвета, акцент", icon: Palette },
  { href: "/settings/privacy", label: "Приватность", desc: "Sealed Sender, OHTTP, блокировка", icon: Shield },
  { href: "/settings/storage", label: "Данные и хранилище", desc: "Экспорт, очистка, медиа", icon: HardDrive },
  { href: "/settings/notifications", label: "Уведомления", desc: "Звуки, пуши, режим тишины", icon: Bell },
] as const;

export default function SettingsIndexPage() {
  return (
    <div className="space-y-1 px-1">
      {CATEGORIES.map((cat) => (
        <Link
          key={cat.href}
          href={cat.href}
          className="flex items-center gap-3 px-3 min-h-[56px] rounded-lg
                     hover:bg-[var(--bg-tertiary)]/40 transition-colors"
        >
          <div className="w-9 h-9 rounded-lg bg-[var(--accent-color)]/10 flex items-center justify-center shrink-0">
            <Icon icon={cat.icon} size={18} className="text-[var(--accent-color)]" />
          </div>
          <div className="flex-1 min-w-0">
            <span className="text-sm text-text-primary block">{cat.label}</span>
            <span className="text-xs text-text-disabled">{cat.desc}</span>
          </div>
          <Icon icon={ChevronRight} size={16} className="text-text-disabled shrink-0" />
        </Link>
      ))}
    </div>
  );
}
