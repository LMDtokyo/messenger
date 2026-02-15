import Link from "next/link";
import { NovaLogo } from "@/app/nova-logo";
import { SystemStatusIndicator } from "@shared/ui/connection-status";
import { Github, FileText, ScrollText, ShieldCheck, BookOpen, Newspaper } from "lucide-react";

const links = [
  { icon: Github, label: "GitHub", href: "https://github.com/nova-messenger" },
  { icon: FileText, label: "Whitepaper", href: "/whitepaper" },
  { icon: ScrollText, label: "Manifesto", href: "/manifesto" },
  { icon: BookOpen, label: "Docs", href: "/docs/bot-api" },
  { icon: Newspaper, label: "Blog", href: "/blog" },
  { icon: ShieldCheck, label: "Canary", href: "/manifesto#canary" },
] as const;

export function SiteFooter() {
  return (
    <footer className="border-t border-nova-smoke/30 py-12 px-6">
      <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <NovaLogo size={14} />
          <span className="text-xs text-text-disabled">
            Zero-trace messaging
          </span>
        </div>

        <nav className="flex items-center gap-5 flex-wrap justify-center">
          {links.map(({ icon: LinkIcon, label, href }) => {
            const external = href.startsWith("http");
            const Tag = external ? "a" : Link;
            const props = external
              ? { target: "_blank" as const, rel: "noopener noreferrer" }
              : {};
            return (
              <Tag
                key={label}
                href={href}
                {...props}
                className="flex items-center gap-1.5 text-xs text-text-secondary
                           hover:text-text-primary transition-colors"
              >
                <LinkIcon size={14} strokeWidth={1.5} />
                {label}
              </Tag>
            );
          })}
        </nav>

        <div className="flex flex-col items-center sm:items-end gap-2">
          <SystemStatusIndicator />
          <p className="text-xs text-text-disabled">
            Open source. Auditable. No tracking.
          </p>
        </div>
      </div>
    </footer>
  );
}
