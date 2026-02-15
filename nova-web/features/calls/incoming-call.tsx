"use client";

import { useCallback } from "react";
import { motion } from "framer-motion";
import { Icon } from "@shared/ui/icon";
import { FractalAvatar } from "@shared/ui/fractal-avatar";
import { Phone, PhoneOff, Video, ShieldCheck } from "lucide-react";

interface IncomingCallProps {
  fingerprint: string;
  displayName: string;
  isVideo: boolean;
  onAccept: () => void;
  onDecline: () => void;
}

export function IncomingCall({
  fingerprint,
  displayName,
  isVideo,
  onAccept,
  onDecline,
}: IncomingCallProps) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-[var(--bg-primary)]/95 backdrop-blur-xl"
    >
      <div className="flex flex-col items-center gap-6">
        <motion.div
          animate={{ scale: [1, 1.08, 1] }}
          transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
        >
          <PulseRing>
            <FractalAvatar fingerprint={fingerprint} size={96} />
          </PulseRing>
        </motion.div>

        <div className="text-center">
          <h2 className="text-lg font-medium text-text-primary">{displayName}</h2>
          <motion.p
            animate={{ opacity: [0.5, 1, 0.5] }}
            transition={{ repeat: Infinity, duration: 1.5 }}
            className="text-sm text-text-secondary mt-1"
          >
            {isVideo ? "Входящий видеозвонок..." : "Входящий аудиозвонок..."}
          </motion.p>
        </div>

        <EncryptionBadge />

        <div className="flex items-center gap-12 mt-8">
          <CallButton
            icon={PhoneOff}
            label="Отклонить"
            color="bg-nova-red"
            onClick={onDecline}
          />
          <CallButton
            icon={isVideo ? Video : Phone}
            label="Принять"
            color="bg-nova-mint"
            onClick={onAccept}
          />
        </div>
      </div>
    </motion.div>
  );
}

interface OutgoingCallProps {
  fingerprint: string;
  displayName: string;
  isVideo: boolean;
  onCancel: () => void;
}

export function OutgoingCall({
  fingerprint,
  displayName,
  isVideo,
  onCancel,
}: OutgoingCallProps) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-[var(--bg-primary)]/95 backdrop-blur-xl"
    >
      <div className="flex flex-col items-center gap-6">
        <PulseRing>
          <FractalAvatar fingerprint={fingerprint} size={96} />
        </PulseRing>

        <div className="text-center">
          <h2 className="text-lg font-medium text-text-primary">{displayName}</h2>
          <motion.p
            animate={{ opacity: [0.5, 1, 0.5] }}
            transition={{ repeat: Infinity, duration: 1.5 }}
            className="text-sm text-text-secondary mt-1"
          >
            {isVideo ? "Видеозвонок..." : "Вызов..."}
          </motion.p>
        </div>

        <EncryptionBadge />

        <div className="mt-8">
          <CallButton
            icon={PhoneOff}
            label="Отменить"
            color="bg-nova-red"
            onClick={onCancel}
          />
        </div>
      </div>
    </motion.div>
  );
}

export function ConnectingCall({
  fingerprint,
  displayName,
  isVideo,
  onCancel,
}: OutgoingCallProps) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[60] flex flex-col items-center justify-center bg-[var(--bg-primary)]/95 backdrop-blur-xl"
    >
      <div className="flex flex-col items-center gap-6">
        <PulseRing>
          <FractalAvatar fingerprint={fingerprint} size={96} />
        </PulseRing>

        <div className="text-center">
          <h2 className="text-lg font-medium text-text-primary">{displayName}</h2>
          <motion.p
            animate={{ opacity: [0.5, 1, 0.5] }}
            transition={{ repeat: Infinity, duration: 1.5 }}
            className="text-sm text-text-secondary mt-1"
          >
            Подключение...
          </motion.p>
        </div>

        <EncryptionBadge />

        <div className="mt-8">
          <CallButton
            icon={PhoneOff}
            label="Отменить"
            color="bg-nova-red"
            onClick={onCancel}
          />
        </div>
      </div>
    </motion.div>
  );
}

function EncryptionBadge() {
  return (
    <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-nova-mint/10 border border-nova-mint/20">
      <Icon icon={ShieldCheck} size={12} className="text-nova-mint" />
      <span className="text-xs text-nova-mint font-medium">
        Secure Call — E2E Verified
      </span>
    </div>
  );
}

function PulseRing({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative">
      <motion.div
        animate={{ scale: [1, 1.5], opacity: [0.4, 0] }}
        transition={{ repeat: Infinity, duration: 1.5, ease: "easeOut" }}
        className="absolute inset-0 rounded-md border-2 border-[var(--accent-color)]"
      />
      <motion.div
        animate={{ scale: [1, 1.3], opacity: [0.2, 0] }}
        transition={{ repeat: Infinity, duration: 1.5, ease: "easeOut", delay: 0.3 }}
        className="absolute inset-0 rounded-md border-2 border-[var(--accent-color)]"
      />
      {children}
    </div>
  );
}

function CallButton({
  icon: ButtonIcon,
  label,
  color,
  onClick,
}: {
  icon: typeof Phone;
  label: string;
  color: string;
  onClick: () => void;
}) {
  return (
    <button onClick={onClick} className="flex flex-col items-center gap-2">
      <motion.div
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.9 }}
        className={`w-14 h-14 rounded-full ${color} flex items-center justify-center shadow-lg`}
      >
        <Icon icon={ButtonIcon} size={24} className="text-white" />
      </motion.div>
      <span className="text-xs text-text-secondary">{label}</span>
    </button>
  );
}
