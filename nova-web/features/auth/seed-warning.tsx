"use client";

import { Button } from "@shared/ui/button";
import { Icon } from "@shared/ui/icon";
import { AlertTriangle, ShieldAlert } from "lucide-react";

interface SeedWarningProps {
  onContinue: () => void;
}

export function SeedWarning({ onContinue }: SeedWarningProps) {
  return (
    <div className="max-w-md mx-auto text-center">
      <div className="w-16 h-16 rounded-full bg-nova-red/10 border border-nova-red/30
                      flex items-center justify-center mx-auto mb-6">
        <Icon icon={ShieldAlert} size={32} className="text-nova-red" />
      </div>

      <h2 className="text-2xl font-semibold mb-3">Before You Begin</h2>

      <p className="text-sm text-text-secondary leading-relaxed mb-8">
        You are about to generate your identity — a 24-word seed phrase.
        This is the <span className="text-text-primary font-medium">only way</span> to
        access and recover your account. There is no &quot;forgot password&quot; option.
      </p>

      <div className="surface p-5 text-left mb-8 space-y-4">
        <WarningItem text="Write the words down on paper. Right now." />
        <WarningItem text="Never take a screenshot or photo." />
        <WarningItem text="Never store it in a notes app, cloud, or messenger." />
        <WarningItem text="Anyone with these 24 words controls your account." />
      </div>

      <Button onClick={onContinue} variant="danger" className="w-full">
        I Understand — Generate Seed Phrase
      </Button>
    </div>
  );
}

function WarningItem({ text }: { text: string }) {
  return (
    <div className="flex items-start gap-3">
      <Icon icon={AlertTriangle} size={14} className="text-nova-amber mt-0.5 shrink-0" />
      <span className="text-sm text-text-primary leading-relaxed">{text}</span>
    </div>
  );
}
