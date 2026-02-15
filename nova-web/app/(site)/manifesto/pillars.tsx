"use client";

import { motion } from "framer-motion";
import { Icon } from "@shared/ui/icon";
import {
  Fingerprint,
  Lock,
  ShieldCheck,
  EyeOff,
  Database,
} from "lucide-react";
import type { ComponentType } from "react";
import type { LucideProps } from "lucide-react";

interface Pillar {
  icon: ComponentType<LucideProps>;
  title: string;
  subtitle: string;
  description: string;
  details: string[];
  accent: string;
  accentBg: string;
}

const PILLARS: Pillar[] = [
  {
    icon: Fingerprint,
    title: "Zero-Registration Identity",
    subtitle: "No phone. No email. No account.",
    description:
      "Your identity is a 12-word seed phrase generated entirely on your device. " +
      "We never ask for, store, or process any personally identifiable information.",
    details: [
      "BIP-39 mnemonic generated from 128-bit entropy",
      "Ed25519 keypair derived locally — private key never leaves device",
      "Authentication via challenge-response, no passwords or OTP",
      "SHA-256 fingerprint as the sole user identifier",
    ],
    accent: "text-nova-cyan",
    accentBg: "bg-nova-cyan/10 border-nova-cyan/20",
  },
  {
    icon: Lock,
    title: "End-to-End by Default",
    subtitle: "Not optional. Not configurable. Always on.",
    description:
      "Every message is encrypted with Signal Protocol (Double Ratchet + X3DH). " +
      "Group chats use MLS (RFC 9420). The server stores only ciphertext it cannot decrypt.",
    details: [
      "Signal Protocol for 1:1 chats — forward secrecy + break-in recovery",
      "MLS for groups — O(log n) key updates, scales to thousands",
      "Messages stored in ScyllaDB as opaque encrypted blobs",
      "Media encrypted client-side with AES-256-GCM before upload",
    ],
    accent: "text-nova-emerald",
    accentBg: "bg-nova-emerald/10 border-nova-emerald/20",
  },
  {
    icon: ShieldCheck,
    title: "ZKP Anti-Spam",
    subtitle: "Prove you're human without revealing who you are.",
    description:
      "Zero-Knowledge Proofs (Groth16 via gnark) let you prove account legitimacy " +
      "without exposing your identity. No CAPTCHA, no phone verification.",
    details: [
      "New accounts complete Proof-of-Work (~5s CPU) at first message",
      "Anonymous credentials issued with 24h TTL",
      "ZK-proof verifiable in O(1) by the server",
      "Reputation is cryptographic — not tied to personal data",
    ],
    accent: "text-nova-violet",
    accentBg: "bg-nova-violet/10 border-nova-violet/20",
  },
  {
    icon: EyeOff,
    title: "Sealed Sender",
    subtitle: "The server delivers — but doesn't know who sent it.",
    description:
      "The sender's identity is encrypted inside the message envelope. " +
      "The server routes by recipient ID only. Only the recipient can unseal the sender.",
    details: [
      "ECIES on Curve25519 — sender fingerprint inside ciphertext",
      "Server sees only: recipient_id + encrypted blob size",
      "XChaCha20-Poly1305 for envelope encryption",
      "Metadata leakage reduced to near-zero",
    ],
    accent: "text-nova-amber",
    accentBg: "bg-nova-amber/10 border-nova-amber/20",
  },
  {
    icon: Database,
    title: "No Metadata",
    subtitle: "What we don't collect, we can't surrender.",
    description:
      "IP addresses are hidden via OHTTP relays. No access logs, no analytics, " +
      "no tracking pixels. Presence uses a pull model — we don't broadcast your status.",
    details: [
      "OHTTP (RFC 9458) — relay sees IP, gateway sees request, neither sees both",
      "Three relay locations: EU, US, Asia — user chooses",
      "Lazy/Pull presence — status fetched on demand, never broadcast",
      "Zero server-side access logs for message content or metadata",
    ],
    accent: "text-nova-red",
    accentBg: "bg-nova-red/10 border-nova-red/20",
  },
];

const stagger = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.12 } },
};

const cardVariant = {
  hidden: { opacity: 0, y: 24 },
  show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: "easeOut" } },
};

export function ManifestoPillars() {
  return (
    <section className="px-6 pb-16">
      <motion.div
        variants={stagger}
        initial="hidden"
        whileInView="show"
        viewport={{ once: true, margin: "-60px" }}
        className="max-w-3xl mx-auto space-y-6"
      >
        {PILLARS.map((pillar, i) => (
          <motion.article
            key={pillar.title}
            variants={cardVariant}
            className="surface rounded-lg border border-nova-smoke/30 overflow-hidden"
          >
            <div className="px-6 py-5">
              <div className="flex items-start gap-4 mb-4">
                <div
                  className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${pillar.accentBg}`}
                >
                  <Icon icon={pillar.icon} size={20} className={pillar.accent} />
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-xs text-text-disabled font-mono">
                      0{i + 1}
                    </span>
                    <h3 className="text-base font-semibold text-text-primary">
                      {pillar.title}
                    </h3>
                  </div>
                  <p className={`text-xs font-medium ${pillar.accent}`}>
                    {pillar.subtitle}
                  </p>
                </div>
              </div>

              <p className="text-sm text-text-secondary leading-relaxed mb-5">
                {pillar.description}
              </p>

              <ul className="space-y-2">
                {pillar.details.map((detail) => (
                  <li
                    key={detail}
                    className="flex items-start gap-2.5 text-xs text-text-secondary"
                  >
                    <span className={`mt-0.5 shrink-0 ${pillar.accent}`}>
                      &#8250;
                    </span>
                    {detail}
                  </li>
                ))}
              </ul>
            </div>
          </motion.article>
        ))}
      </motion.div>
    </section>
  );
}
