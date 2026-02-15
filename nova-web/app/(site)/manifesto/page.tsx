import type { Metadata } from "next";
import { ManifestoPillars } from "./pillars";
import { WarrantCanary } from "@features/transparency/warrant-canary";

export const metadata: Metadata = {
  title: "Privacy Manifesto — Koto Messenger",
  description:
    "Our commitment to zero-trace communication: Zero-Registration Identity, End-to-End Encryption, ZKP Anti-Spam, Sealed Sender, and Zero Metadata.",
};

export default function ManifestoPage() {
  return (
    <>
      <section className="pt-16 pb-12 px-6">
        <div className="max-w-3xl mx-auto text-center">
          <div className="flex items-center justify-center gap-2 mb-4">
            <span className="px-2 py-0.5 rounded bg-nova-cyan/10 text-xs text-nova-cyan font-mono">
              v2.3
            </span>
            <span className="text-xs text-text-disabled">February 2026</span>
          </div>
          <h1 className="text-3xl font-bold text-text-primary mb-4">
            Privacy Manifesto
          </h1>
          <p className="text-sm text-text-secondary leading-relaxed max-w-xl mx-auto">
            Privacy is not an option we toggle on.
            It is the architecture. The protocol. The default.
            These are the five pillars Koto is built on.
          </p>
        </div>
      </section>

      <ManifestoPillars />
      <WarrantCanary />
    </>
  );
}
