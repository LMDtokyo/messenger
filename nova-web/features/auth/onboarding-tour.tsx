"use client";

import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Icon } from "@shared/ui/icon";
import { Button } from "@shared/ui/button";
import {
  Fingerprint,
  Lock,
  ShieldCheck,
  Eye,
  Zap,
  ChevronRight,
  ChevronLeft,
  X,
} from "lucide-react";

interface OnboardingTourProps {
  onComplete: () => void;
}

const STEPS = [
  {
    icon: Fingerprint,
    title: "Zero-Trace Identity",
    desc: "Ваш аккаунт — это Seed-фраза из 12 слов. Ни телефона, ни email. Только вы владеете ключами.",
    accent: "text-[var(--accent-color)]",
  },
  {
    icon: Lock,
    title: "End-to-End Encryption",
    desc: "Каждое сообщение зашифровано Signal Protocol. Даже сервер не может прочитать вашу переписку.",
    accent: "text-nova-mint",
  },
  {
    icon: ShieldCheck,
    title: "Sealed Sender",
    desc: "Сервер не знает, кто отправил сообщение. Метаданные защищены на уровне протокола.",
    accent: "text-nova-mint",
  },
  {
    icon: Eye,
    title: "Privacy Overlay",
    desc: "При потере фокуса экран размывается. Panic Button (Ctrl+Shift+X) мгновенно уничтожает данные.",
    accent: "text-nova-amber",
  },
  {
    icon: Zap,
    title: "ZKP Anti-Spam",
    desc: "Защита от спама через Zero-Knowledge Proof. Никакой капчи — ваша репутация подтверждается криптографически.",
    accent: "text-[var(--accent-color)]",
  },
] as const;

export function OnboardingTour({ onComplete }: OnboardingTourProps) {
  const [step, setStep] = useState(0);
  const [direction, setDirection] = useState(1);
  const current = STEPS[step];
  const isLast = step === STEPS.length - 1;

  const goNext = useCallback(() => {
    if (isLast) {
      onComplete();
      return;
    }
    setDirection(1);
    setStep((s) => s + 1);
  }, [isLast, onComplete]);

  const goPrev = useCallback(() => {
    setDirection(-1);
    setStep((s) => Math.max(0, s - 1));
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 backdrop-blur-sm"
    >
      <motion.div
        initial={{ scale: 0.92, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.92, opacity: 0 }}
        transition={{ duration: 0.2 }}
        className="relative w-full max-w-md mx-4 surface-elevated rounded-xl overflow-hidden"
      >
        <button
          onClick={onComplete}
          className="absolute top-3 right-3 p-2 rounded-lg hover:bg-[var(--bg-tertiary)] transition-colors z-10"
        >
          <Icon icon={X} size={16} className="text-text-disabled" />
        </button>

        <div className="px-8 pt-10 pb-8">
          <AnimatePresence mode="wait" custom={direction}>
            <motion.div
              key={step}
              custom={direction}
              initial={{ opacity: 0, x: direction * 40 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: direction * -40 }}
              transition={{ duration: 0.2 }}
              className="flex flex-col items-center text-center"
            >
              <div className="w-16 h-16 rounded-2xl bg-[var(--bg-tertiary)] flex items-center justify-center mb-6">
                <Icon icon={current.icon} size={28} className={current.accent} />
              </div>

              <h2 className="text-lg font-semibold text-text-primary mb-2">
                {current.title}
              </h2>
              <p className="text-sm text-text-secondary leading-relaxed max-w-xs">
                {current.desc}
              </p>
            </motion.div>
          </AnimatePresence>

          <div className="flex items-center justify-center gap-1.5 mt-8 mb-6">
            {STEPS.map((_, i) => (
              <div
                key={i}
                className={`h-1 rounded-full transition-all duration-300 ${
                  i === step
                    ? "w-6 bg-[var(--accent-color)]"
                    : "w-1.5 bg-nova-smoke/40"
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-3">
            {step > 0 && (
              <Button variant="ghost" onClick={goPrev} className="flex items-center gap-1 text-xs">
                <Icon icon={ChevronLeft} size={14} />
                Назад
              </Button>
            )}
            <Button
              variant="primary"
              onClick={goNext}
              className="flex-1 flex items-center justify-center gap-1.5 text-sm"
            >
              {isLast ? "Начать" : "Далее"}
              {!isLast && <Icon icon={ChevronRight} size={14} />}
            </Button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
