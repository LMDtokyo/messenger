import { Fingerprint, EyeOff, ShieldCheck } from "lucide-react";

export function PhilosophyGrid() {
  return (
    <section className="py-24 px-6 border-t border-nova-smoke/30">
      <div className="max-w-5xl mx-auto">
        <h2 className="text-2xl font-semibold text-center mb-4">
          Privacy is not a feature — it&apos;s the architecture
        </h2>
        <p className="text-sm text-text-secondary text-center mb-14 max-w-lg mx-auto">
          Every layer of Koto is designed to know as little as possible about you.
        </p>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <ZeroTraceCard />
          <SealedSenderCard />
          <ZkpAntiSpamCard />
        </div>
      </div>
    </section>
  );
}

function ZeroTraceCard() {
  return (
    <div className="surface p-6 flex flex-col">
      <Fingerprint size={24} strokeWidth={1.5} className="text-nova-cyan mb-4" />
      <h3 className="text-lg font-medium mb-3">Zero-Trace Identity</h3>
      <p className="text-sm text-text-secondary leading-relaxed mb-5">
        No phone number. No email. No IP logging. Your identity is a 24-word
        seed phrase generated entirely offline on your device.
      </p>
      <div className="mt-auto surface-elevated p-4 font-mono text-xs">
        <div className="text-text-disabled mb-2">Registration requires:</div>
        <div className="flex flex-col gap-1">
          <Row label="Phone" value="never" bad />
          <Row label="Email" value="never" bad />
          <Row label="IP logged" value="never" bad />
          <Row label="Identity" value="BIP-39 Seed (local)" good />
          <Row label="Auth" value="Ed25519 challenge-response" good />
        </div>
      </div>
    </div>
  );
}

function SealedSenderCard() {
  return (
    <div className="surface p-6 flex flex-col">
      <EyeOff size={24} strokeWidth={1.5} className="text-nova-cyan mb-4" />
      <h3 className="text-lg font-medium mb-3">Sealed Sender</h3>
      <p className="text-sm text-text-secondary leading-relaxed mb-5">
        The server delivers your message without knowing who sent it.
        Only the recipient can unseal the envelope and see the sender.
      </p>
      <div className="mt-auto surface-elevated p-4 font-mono text-xs">
        <div className="text-text-disabled mb-2">What the server sees:</div>
        <div className="flex flex-col gap-2.5">
          <SchemaRow from="Alice" arrow="encrypts" to="Sealed Envelope" />
          <SchemaRow from="Server" arrow="sees only" to="→ recipient_key" />
          <SchemaRow from="Server" arrow="sender?" to="████████ unknown" highlight />
          <SchemaRow from="Bob" arrow="unseals" to="message + sender" />
        </div>
      </div>
    </div>
  );
}

function ZkpAntiSpamCard() {
  return (
    <div className="surface p-6 flex flex-col">
      <ShieldCheck size={24} strokeWidth={1.5} className="text-nova-cyan mb-4" />
      <h3 className="text-lg font-medium mb-3">ZKP Anti-Spam</h3>
      <p className="text-sm text-text-secondary leading-relaxed mb-5">
        Zero-Knowledge Proofs let you prove you&apos;re not a bot — without
        revealing who you are. No phone verification. No CAPTCHA.
      </p>
      <div className="mt-auto surface-elevated p-4 font-mono text-xs">
        <div className="text-text-disabled mb-2">How it works:</div>
        <div className="flex flex-col gap-1.5">
          <Step n={1} text="Client solves Proof-of-Work (~5s CPU)" />
          <Step n={2} text="Receives anonymous credential (24h TTL)" />
          <Step n={3} text='Sends ZK-proof: "I have valid credential"' />
          <Step n={4} text="Server verifies proof, never sees identity" />
        </div>
      </div>
    </div>
  );
}

function Row({ label, value, good, bad }: {
  label: string; value: string; good?: boolean; bad?: boolean;
}) {
  return (
    <div className="flex justify-between">
      <span className="text-text-secondary">{label}</span>
      <span className={bad ? "text-nova-red line-through" : good ? "text-nova-emerald" : ""}>
        {value}
      </span>
    </div>
  );
}

function SchemaRow({ from, arrow, to, highlight }: {
  from: string; arrow: string; to: string; highlight?: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-text-secondary w-12 shrink-0">{from}</span>
      <span className="text-text-disabled text-[10px]">{arrow}</span>
      <span className={highlight ? "text-nova-red" : "text-nova-emerald"}>{to}</span>
    </div>
  );
}

function Step({ n, text }: { n: number; text: string }) {
  return (
    <div className="flex gap-2">
      <span className="text-nova-cyan">{n}.</span>
      <span className="text-text-secondary">{text}</span>
    </div>
  );
}
