import type { Metadata } from "next";
import { OverviewSection } from "./_sections/overview";
import { TypesSection } from "./_sections/types";
import { MethodsSection } from "./_sections/methods";
import { WebhooksSection } from "./_sections/webhooks";
import { GettingUpdatesSection } from "./_sections/getting-updates";
import { KotoFatherSection } from "./_sections/novafather";
import { ExamplesSection } from "./_sections/examples";
import { ErrorsSection } from "./_sections/errors";

export const metadata: Metadata = {
  title: "Bot API Documentation — Koto Messenger",
  description:
    "Complete Bot API reference for Koto Messenger. Register bots, send messages, set webhooks, and build integrations.",
};

export default function BotApiDocsPage() {
  return (
    <div>
      <div className="mb-12">
        <div className="flex items-center gap-2 mb-3">
          <span className="px-2 py-0.5 rounded bg-nova-cyan/10 text-xs text-nova-cyan font-mono">
            v1.0
          </span>
          <span className="text-xs text-text-disabled">February 2026</span>
        </div>
        <h1 className="text-3xl font-bold text-text-primary mb-3">
          Bot API
        </h1>
        <p className="text-sm text-text-secondary leading-relaxed max-w-2xl">
          Build bots for Koto Messenger. Register via KotoFather, receive messages
          through webhooks or long-polling, and reply with rich content including
          inline keyboards.
        </p>
      </div>

      <OverviewSection />
      <TypesSection />
      <MethodsSection />
      <WebhooksSection />
      <GettingUpdatesSection />
      <KotoFatherSection />
      <ExamplesSection />
      <ErrorsSection />
    </div>
  );
}
