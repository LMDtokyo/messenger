"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown } from "lucide-react";

const SECTIONS = [
  { id: "overview", label: "Overview" },
  { id: "types", label: "Types" },
  { id: "methods", label: "Methods" },
  { id: "webhooks", label: "Webhooks" },
  { id: "getting-updates", label: "Getting Updates" },
  { id: "novafather", label: "NovaFather" },
  { id: "examples", label: "Examples" },
  { id: "errors", label: "Error Codes" },
] as const;

const NAV = [
  { href: "/docs/bot-api", label: "Bot API" },
] as const;

export function DocsSidebar() {
  const pathname = usePathname();
  const isBotApi = pathname === "/docs/bot-api";
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <>
      {isBotApi && (
        <div className="lg:hidden mb-6 surface rounded-lg border border-nova-smoke/30">
          <button
            onClick={() => setMobileOpen((v) => !v)}
            className="w-full flex items-center justify-between px-4 py-3 text-sm text-text-primary"
          >
            <span>On this page</span>
            <ChevronDown
              size={16}
              className={`text-text-disabled transition-transform ${mobileOpen ? "rotate-180" : ""}`}
            />
          </button>
          {mobileOpen && (
            <nav className="px-4 pb-3 space-y-1 border-t border-nova-smoke/30 pt-2">
              {SECTIONS.map((s) => (
                <a
                  key={s.id}
                  href={`#${s.id}`}
                  onClick={() => setMobileOpen(false)}
                  className="block text-xs py-1.5 text-text-secondary hover:text-nova-cyan transition-colors"
                >
                  {s.label}
                </a>
              ))}
            </nav>
          )}
        </div>
      )}

      <aside className="hidden lg:block w-56 shrink-0">
        <div className="sticky top-24 space-y-6">
          <nav className="space-y-1">
            <h3 className="text-xs font-semibold text-text-secondary uppercase tracking-wider mb-3">
              Documentation
            </h3>
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`block text-sm py-1.5 px-3 rounded transition-colors ${
                  pathname === item.href
                    ? "text-nova-cyan bg-nova-cyan/10"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {isBotApi && (
            <nav className="space-y-0.5">
              <h3 className="text-xs font-semibold text-text-secondary uppercase tracking-wider mb-3">
                On this page
              </h3>
              {SECTIONS.map((s) => (
                <a
                  key={s.id}
                  href={`#${s.id}`}
                  className="block text-xs py-1 px-3 text-text-secondary hover:text-nova-cyan transition-colors"
                >
                  {s.label}
                </a>
              ))}
            </nav>
          )}
        </div>
      </aside>
    </>
  );
}
