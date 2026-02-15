"use client";

import { motion } from "framer-motion";
import { Icon } from "@shared/ui/icon";
import { ShieldCheck, Calendar, FileKey } from "lucide-react";

const LAST_UPDATED = "2026-02-11";

const STATEMENTS = [
  "We have NOT received any National Security Letters.",
  "We have NOT received any court orders under seal.",
  "We have NOT been subject to any gag order by any government.",
  "We have NOT placed any backdoors in our software.",
  "We have NOT provided any user data to any third party.",
  "We have NOT been forced to modify our system to allow access or data collection.",
] as const;

const PGP_STUB = `-----BEGIN PGP SIGNATURE-----

iHUEABYIAB0WIQTxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxFiEE
xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
=xxxx
-----END PGP SIGNATURE-----`;

const stagger = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.08 } },
};

const fadeIn = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3 } },
};

export function WarrantCanary() {
  return (
    <section className="py-20 px-6">
      <div className="max-w-3xl mx-auto">
        <motion.div
          variants={stagger}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: "-80px" }}
        >
          <motion.div variants={fadeIn} className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-lg bg-nova-mint/10 border border-nova-mint/20 flex items-center justify-center">
              <Icon icon={ShieldCheck} size={20} className="text-nova-mint" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-text-primary">
                Warrant Canary
              </h2>
              <p className="text-xs text-text-secondary">
                Transparency report — cryptographically signed
              </p>
            </div>
          </motion.div>

          <motion.div
            variants={fadeIn}
            className="surface rounded-lg border border-nova-smoke/30 overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-nova-smoke/20 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Icon icon={Calendar} size={14} className="text-text-disabled" />
                <span className="text-xs text-text-secondary font-mono">
                  Last updated: {LAST_UPDATED}
                </span>
              </div>
              <div className="flex items-center gap-1.5 px-2 py-1 rounded bg-nova-mint/10">
                <div className="w-1.5 h-1.5 rounded-full bg-nova-mint animate-pulse" />
                <span className="text-xs text-nova-mint font-medium">
                  All clear
                </span>
              </div>
            </div>

            <div className="px-6 py-5">
              <p className="text-sm text-text-secondary mb-5 leading-relaxed">
                As of <span className="text-text-primary font-mono">{LAST_UPDATED}</span>,
                the Koto Messenger team makes the following statements:
              </p>

              <motion.ul
                variants={stagger}
                className="space-y-3"
              >
                {STATEMENTS.map((statement) => (
                  <motion.li
                    key={statement}
                    variants={fadeIn}
                    className="flex items-start gap-3 text-sm"
                  >
                    <span className="text-nova-mint mt-0.5 shrink-0">
                      &#10003;
                    </span>
                    <span className="text-text-secondary">{statement}</span>
                  </motion.li>
                ))}
              </motion.ul>
            </div>

            <div className="px-6 py-4 border-t border-nova-smoke/20">
              <div className="flex items-center gap-2 mb-2">
                <Icon icon={FileKey} size={14} className="text-text-disabled" />
                <span className="text-xs text-text-disabled">PGP Signature</span>
              </div>
              <pre className="text-[10px] text-text-disabled font-mono leading-tight select-all">
                {PGP_STUB}
              </pre>
            </div>
          </motion.div>

          <motion.p
            variants={fadeIn}
            className="text-xs text-text-disabled mt-4 leading-relaxed"
          >
            This canary is updated monthly. If this statement is not updated within 35 days,
            assume that one or more of the above statements may no longer be true.
            History of all canary updates is available in the public Git repository.
          </motion.p>
        </motion.div>
      </div>
    </section>
  );
}
