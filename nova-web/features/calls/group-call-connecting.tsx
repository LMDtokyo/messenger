"use client";

import { motion } from "framer-motion";
import { Icon } from "@shared/ui/icon";
import { PhoneOff, ShieldCheck, Users } from "lucide-react";
import { PRESS_TAP, ORGANIC_SPRING } from "@shared/config/motion";

interface GroupCallConnectingProps {
  groupName: string;
  onCancel: () => void;
}

export function GroupCallConnecting({ groupName, onCancel }: GroupCallConnectingProps) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-[var(--bg-primary)]"
    >
      <div className="flex flex-col items-center gap-6">
        <motion.div
          animate={{ scale: [1, 1.1, 1], opacity: [0.6, 1, 0.6] }}
          transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
          className="w-24 h-24 rounded-3xl bg-[var(--bg-tertiary)] flex items-center justify-center"
          style={{ border: "1px solid var(--border-primary)" }}
        >
          <Icon icon={Users} size={40} className="text-nova-mint" />
        </motion.div>

        <div className="text-center">
          <h2 className="text-lg font-medium text-text-primary">{groupName}</h2>
          <motion.p
            animate={{ opacity: [0.4, 1, 0.4] }}
            transition={{ repeat: Infinity, duration: 1.5 }}
            className="text-sm text-text-secondary mt-1"
          >
            Подключение к звонку...
          </motion.p>
        </div>

        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-nova-mint/10 border border-nova-mint/20">
          <Icon icon={ShieldCheck} size={12} className="text-nova-mint" />
          <span className="text-xs text-nova-mint font-medium">E2E Group Call</span>
        </div>

        <motion.button
          whileTap={PRESS_TAP}
          transition={ORGANIC_SPRING}
          onClick={onCancel}
          className="mt-6 w-14 h-14 rounded-full bg-nova-red flex items-center justify-center"
          style={{ boxShadow: "0 4px 20px rgba(239,68,68,0.3)" }}
        >
          <Icon icon={PhoneOff} size={24} className="text-white" />
        </motion.button>
      </div>
    </motion.div>
  );
}
