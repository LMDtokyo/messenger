import type { ReactNode } from "react";
import Link from "next/link";
import { privateMetadata } from "@shared/config/metadata";
import { NovaLogo } from "../nova-logo";

export const metadata = privateMetadata;

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-nova-black flex flex-col">
      <header
        className="h-14 px-6 flex items-center"
        style={{ boxShadow: "0 1px 0 var(--border-primary)" }}
      >
        <Link href="/">
          <NovaLogo size={18} />
        </Link>
      </header>
      <main className="flex-1 flex items-center justify-center px-6 py-12">
        {children}
      </main>
    </div>
  );
}
