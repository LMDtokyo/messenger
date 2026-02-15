"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { NovaLogo } from "@/app/nova-logo";
import { NAV_LINKS } from "./site-nav-links";
import { Menu, X } from "lucide-react";

export function SiteHeader() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="fixed top-0 w-full z-40 bg-nova-black/80 backdrop-blur-sm border-b border-nova-smoke/50">
      <nav className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
        <Link href="/" className="shrink-0">
          <NovaLogo size={20} />
        </Link>

        <div className="hidden md:flex items-center gap-6">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`text-sm transition-colors ${
                pathname.startsWith(link.href)
                  ? "text-nova-cyan"
                  : "text-text-secondary hover:text-text-primary"
              }`}
            >
              {link.label}
            </Link>
          ))}
        </div>

        <div className="hidden md:flex gap-3">
          <a href="https://web.koto.run/restore" className="btn-secondary text-sm py-2 px-4">
            Restore
          </a>
          <a href="https://web.koto.run/create" className="btn-primary text-sm py-2 px-4">
            Create Identity
          </a>
        </div>

        <button
          onClick={() => setMobileOpen((v) => !v)}
          className="md:hidden p-2 rounded text-text-secondary hover:text-text-primary transition-colors"
        >
          {mobileOpen ? <X size={20} /> : <Menu size={20} />}
        </button>
      </nav>

      {mobileOpen && (
        <div className="md:hidden border-t border-nova-smoke/30 bg-nova-black/95 backdrop-blur-sm">
          <div className="max-w-6xl mx-auto px-6 py-4 flex flex-col gap-3">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className={`text-sm py-2 transition-colors ${
                  pathname.startsWith(link.href)
                    ? "text-nova-cyan"
                    : "text-text-secondary hover:text-text-primary"
                }`}
              >
                {link.label}
              </Link>
            ))}
            <div className="flex gap-3 pt-3 border-t border-nova-smoke/30">
              <a href="https://web.koto.run/restore" className="btn-secondary text-sm py-2 px-4 flex-1 text-center">
                Restore
              </a>
              <a href="https://web.koto.run/create" className="btn-primary text-sm py-2 px-4 flex-1 text-center">
                Create Identity
              </a>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
