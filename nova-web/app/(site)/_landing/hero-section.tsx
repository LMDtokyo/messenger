import Link from "next/link";
import { NovaLogo } from "@/app/nova-logo";

export function HeroSection() {
  return (
    <section className="pt-32 pb-24 px-6 relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(0,240,255,0.03)_0%,transparent_70%)]" />

      <div className="max-w-3xl mx-auto text-center relative">
        <div className="mb-8 flex justify-center">
          <div className="animate-pulse-glow rounded-full p-4">
            <NovaLogo size={48} />
          </div>
        </div>

        <h1 className="text-3xl sm:text-[44px] sm:leading-[52px] font-semibold tracking-tight text-text-primary mb-4">
          Your Digital Sanctuary
        </h1>

        <p className="text-lg text-text-secondary max-w-xl mx-auto mb-4">
          No phone. No email. No trace.
        </p>
        <p className="text-base text-text-secondary/70 max-w-md mx-auto mb-10">
          Encrypted messaging built on Zero-Knowledge Proofs, Signal Protocol,
          and Sealed Sender — for those who value privacy above all else.
        </p>

        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <a href="https://web.koto.run/create" className="btn-primary text-base py-3.5 px-8">
            Create New Identity
          </a>
          <Link href="/docs/bot-api" className="btn-secondary text-base py-3.5 px-8">
            Documentation
          </Link>
          <a href="https://web.koto.run/restore" className="btn-secondary text-base py-3.5 px-8">
            Restore from Seed Phrase
          </a>
        </div>
      </div>
    </section>
  );
}
