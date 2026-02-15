import { Check, X, Minus } from "lucide-react";

type Support = "yes" | "no" | "partial";

interface Row {
  feature: string;
  nova: Support;
  signal: Support;
  telegram: Support;
  novaNote?: string;
}

const rows: Row[] = [
  { feature: "No phone/email required", nova: "yes", signal: "no", telegram: "no", novaNote: "BIP-39 seed only" },
  { feature: "E2E encryption (default)", nova: "yes", signal: "yes", telegram: "no", novaNote: "Signal Protocol" },
  { feature: "Sealed Sender", nova: "yes", signal: "yes", telegram: "no", novaNote: "Server blind to sender" },
  { feature: "IP hiding (OHTTP)", nova: "yes", signal: "no", telegram: "no", novaNote: "Oblivious HTTP relay" },
  { feature: "Anonymous anti-spam", nova: "yes", signal: "no", telegram: "no", novaNote: "ZKP + Nullifiers" },
  { feature: "Open source", nova: "yes", signal: "yes", telegram: "partial", novaNote: "Full stack" },
  { feature: "Decentralized identity", nova: "yes", signal: "no", telegram: "no", novaNote: "Ed25519 key pair" },
  { feature: "Group E2E (MLS)", nova: "yes", signal: "partial", telegram: "no", novaNote: "RFC 9420 for 100+ members" },
];

function SupportIcon({ value }: { value: Support }) {
  switch (value) {
    case "yes":
      return <Check size={14} className="text-nova-emerald" />;
    case "no":
      return <X size={14} className="text-nova-red" />;
    case "partial":
      return <Minus size={14} className="text-nova-amber" />;
  }
}

export function ComparisonTable() {
  return (
    <section className="py-24 px-6 border-t border-nova-smoke/30">
      <div className="max-w-4xl mx-auto">
        <h2 className="text-2xl font-semibold text-center mb-4">
          How Koto compares
        </h2>
        <p className="text-sm text-text-secondary text-center mb-12 max-w-md mx-auto">
          Anonymity isn&apos;t an add-on. It&apos;s the foundation.
        </p>

        <div className="surface overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-nova-smoke/50">
                <th className="text-left px-5 py-3 text-text-secondary font-normal">Feature</th>
                <th className="px-5 py-3 text-nova-cyan font-medium">Koto</th>
                <th className="px-5 py-3 text-text-secondary font-normal">Signal</th>
                <th className="px-5 py-3 text-text-secondary font-normal">Telegram</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.feature} className="border-b border-nova-smoke/20 last:border-b-0">
                  <td className="px-5 py-3 text-text-primary">
                    {row.feature}
                    {row.novaNote && (
                      <span className="block text-xs text-text-disabled mt-0.5">{row.novaNote}</span>
                    )}
                  </td>
                  <td className="px-5 py-3 text-center">
                    <span className="inline-flex justify-center"><SupportIcon value={row.nova} /></span>
                  </td>
                  <td className="px-5 py-3 text-center">
                    <span className="inline-flex justify-center"><SupportIcon value={row.signal} /></span>
                  </td>
                  <td className="px-5 py-3 text-center">
                    <span className="inline-flex justify-center"><SupportIcon value={row.telegram} /></span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
