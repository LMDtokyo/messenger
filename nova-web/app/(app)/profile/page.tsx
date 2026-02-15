"use client";

import Link from "next/link";
import { Icon } from "@shared/ui/icon";
import { ArrowLeft, Menu } from "lucide-react";
import { useMobileNavStore } from "@shared/stores/mobile-nav-store";
import { useBackSwipe } from "@shared/hooks/use-back-swipe";
import { ProfileIdentity } from "@features/profile/profile-identity";
import { ProfileStatus } from "@features/profile/profile-status";
import { ProfileReputation } from "@features/profile/profile-reputation";
import { AvatarSettings } from "@features/settings/avatar-settings";

export default function ProfilePage() {
  const openSidebar = useMobileNavStore((s) => s.openSidebar);
  useBackSwipe("/chat");

  return (
    <div className="flex-1 flex flex-col overflow-hidden">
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
        <Link
          href="/chat"
          className="p-1.5 rounded hover:bg-[var(--bg-tertiary)] transition-colors hidden md:flex"
        >
          <Icon icon={ArrowLeft} size={18} className="text-text-secondary" />
        </Link>
        <span className="text-sm font-medium text-text-primary">Профиль</span>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-6">
        <div className="max-w-2xl mx-auto space-y-10">
          <ProfileIdentity />
          <ProfileStatus />
          <AvatarSettings />
          <ProfileReputation />
        </div>
      </div>
    </div>
  );
}
