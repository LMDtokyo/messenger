"use client";

import { useState, useCallback, useMemo } from "react";
import { motion } from "framer-motion";
import { useContactsStore } from "@shared/stores/contacts-store";
import { usePresenceStore } from "@shared/stores/presence-store";
import { Icon } from "@shared/ui/icon";
import { ContactAvatar } from "@shared/ui/user-avatar";
import { ORGANIC_SPRING, PRESS_TAP } from "@shared/config/motion";
import {
  X, Fingerprint, Copy, Check, ShieldCheck, ShieldAlert,
  MessageSquare, Users, Star, Lock, Calendar, Monitor, Image,
} from "lucide-react";

interface UserProfileProps {
  chatId: string;
  onClose: () => void;
}

function computeSafetyNumber(a: string, b: string): string {
  const combined = a < b ? a + b : b + a;
  const nums: number[] = [];
  for (let i = 0; i < combined.length && nums.length < 20; i++) {
    nums.push(combined.charCodeAt(i) % 100);
  }
  while (nums.length < 20) nums.push(0);
  return nums.map((n) => String(n).padStart(2, "0")).join(" ");
}

export function UserProfile({ chatId, onClose }: UserProfileProps) {
  const contact = useContactsStore((s) => s.contacts.get(chatId.toLowerCase()));
  const updateContact = useContactsStore((s) => s.updateContact);
  const presence = usePresenceStore((s) => s.getStatus(chatId));

  const fingerprint = chatId;
  const displayName = contact?.displayName || fingerprint.slice(0, 8);
  const isOnline = presence?.online ?? false;
  const isVerified = contact?.verified ?? false;

  const safetyNumber = useMemo(
    () => computeSafetyNumber(fingerprint, contact?.publicKey ?? fingerprint),
    [fingerprint, contact?.publicKey]
  );

  const handleToggleVerified = useCallback(() => {
    if (!contact) return;
    updateContact({ ...contact, verified: !isVerified });
  }, [contact, isVerified, updateContact]);

  return (
    <aside
      className="w-detail shrink-0 flex flex-col overflow-hidden bg-[var(--bg-secondary)]"
      style={{ boxShadow: "-1px 0 0 var(--border-primary)" }}
    >
      <header className="h-14 px-4 flex items-center justify-between shrink-0">
        <span className="text-sm font-medium text-text-primary">Профиль</span>
        <button
          onClick={onClose}
          className="p-1.5 rounded-xl hover:bg-[var(--bg-tertiary)] transition-colors"
        >
          <Icon icon={X} size={16} className="text-text-secondary" />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto">
        <div className="rounded-xl mx-3 overflow-hidden" style={{ background: "var(--bg-tertiary)", border: "1px solid var(--border-primary)" }}>
          <div className="h-20 relative" style={{ background: "linear-gradient(135deg, #6366F1, #8B5CF6)" }}>
            <div className="absolute -bottom-8 left-5">
              <ContactAvatar
                fingerprint={fingerprint}
                avatarUrl={contact?.avatarUrl}
                size={64}
              />
            </div>
          </div>

          <div className="pt-12 px-5 pb-5 space-y-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[16px] font-semibold text-text-primary">{displayName}</span>
                {isVerified && <Icon icon={ShieldCheck} size={14} className="text-nova-mint" />}
                <span className={`w-2 h-2 rounded-full ${isOnline ? "bg-nova-mint" : "bg-text-disabled"}`} />
              </div>
              <div className="flex items-center gap-1.5 mt-1">
                <Icon icon={Fingerprint} size={11} className="text-text-secondary" />
                <span className="text-[11px] text-text-secondary font-mono">
                  {fingerprint.slice(0, 8)}...{fingerprint.slice(-8)}
                </span>
                <CopyBtn text={fingerprint} />
              </div>
            </div>

            <div className="flex gap-3">
              {[
                { icon: MessageSquare, label: "—", desc: "Сообщения" },
                { icon: Users, label: "—", desc: "Контакты" },
                { icon: Star, label: "—", desc: "Репутация" },
              ].map((stat) => (
                <div
                  key={stat.desc}
                  className="flex-1 flex flex-col items-center py-2.5 rounded-lg"
                  style={{ background: "var(--bg-elevated)" }}
                >
                  <Icon icon={stat.icon} size={14} className="text-[var(--accent-color)]" />
                  <span className="text-[14px] font-semibold text-text-primary mt-0.5">{stat.label}</span>
                  <span className="text-[10px] text-text-secondary">{stat.desc}</span>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <InfoRow icon={Lock} label="E2E Encryption" value="Signal Protocol" />
              <InfoRow icon={Calendar} label="Добавлен" value={contact?.addedAt ? new Date(contact.addedAt).toLocaleDateString("ru-RU") : "—"} />
            </div>

            <motion.button
              whileTap={PRESS_TAP}
              transition={ORGANIC_SPRING}
              className="w-full py-2.5 rounded-lg text-white text-sm font-medium"
              style={{ background: "var(--accent-color)" }}
            >
              Написать сообщение
            </motion.button>
          </div>
        </div>

        <Section title="Верификация" icon={isVerified ? ShieldCheck : ShieldAlert}>
          <div className="rounded-lg p-3 mb-3" style={{ background: "var(--bg-tertiary)" }}>
            <div className="flex items-center gap-2 mb-2">
              <Icon
                icon={isVerified ? ShieldCheck : ShieldAlert}
                size={14}
                className={isVerified ? "text-nova-mint" : "text-nova-amber"}
              />
              <span className={`text-xs font-medium ${isVerified ? "text-nova-mint" : "text-nova-amber"}`}>
                {isVerified ? "Верифицированный контакт" : "Не верифицирован"}
              </span>
            </div>
            <p className="text-xs text-text-disabled leading-relaxed">
              {isVerified
                ? "Вы подтвердили личность этого контакта через Safety Number."
                : "Сравните Safety Numbers лично или через доверенный канал."}
            </p>
          </div>
          <motion.button
            whileTap={PRESS_TAP}
            transition={ORGANIC_SPRING}
            onClick={handleToggleVerified}
            className="w-full py-2.5 rounded-lg text-sm font-medium transition-colors"
            style={{
              background: isVerified ? "transparent" : "var(--accent-color)",
              color: isVerified ? "var(--accent-color)" : "#fff",
              border: isVerified ? "1px solid var(--accent-color)" : "none",
            }}
          >
            {isVerified ? "Снять верификацию" : "Отметить как верифицированный"}
          </motion.button>
        </Section>

        <Section title="Safety Number" icon={Fingerprint}>
          <div className="rounded-lg p-3" style={{ background: "var(--bg-tertiary)" }}>
            <p className="font-mono text-xs text-[var(--accent-color)] leading-relaxed tracking-widest break-all">
              {safetyNumber}
            </p>
          </div>
          <p className="text-xs text-text-disabled mt-2 leading-relaxed">
            Если число изменится, переверифицируйте контакт.
          </p>
        </Section>

        <Section title="Устройства" icon={Monitor}>
          <div className="rounded-lg p-3" style={{ background: "var(--bg-tertiary)" }}>
            <div className="flex items-center gap-3">
              <Icon icon={Monitor} size={16} className="text-text-secondary shrink-0" />
              <div className="flex-1 min-w-0">
                <span className="text-xs text-text-primary block truncate">{displayName}</span>
                <span className="text-xs text-text-disabled">{isOnline ? "Online" : "Offline"}</span>
              </div>
            </div>
          </div>
        </Section>

        <Section title="Зашифрованные медиа" icon={Image}>
          <div className="rounded-lg p-3" style={{ background: "var(--bg-tertiary)" }}>
            <div className="flex items-center gap-2 text-text-disabled">
              <Icon icon={Lock} size={14} />
              <span className="text-xs">Нет общих медиафайлов</span>
            </div>
          </div>
        </Section>
      </div>
    </aside>
  );
}

function CopyBtn({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => {
        navigator.clipboard.writeText(text);
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="p-1 rounded-lg transition-colors"
      style={{ background: "var(--bg-elevated)" }}
    >
      {copied
        ? <Check size={10} className="text-nova-mint" />
        : <Copy size={10} className="text-text-secondary" />}
    </button>
  );
}

function InfoRow({ icon: RowIcon, label, value }: { icon: typeof Lock; label: string; value: string }) {
  return (
    <div
      className="flex items-center justify-between py-2 px-3 rounded-lg"
      style={{ background: "var(--bg-elevated)" }}
    >
      <div className="flex items-center gap-2">
        <Icon icon={RowIcon} size={13} className="text-text-secondary" />
        <span className="text-xs text-text-secondary">{label}</span>
      </div>
      <span className="text-xs text-text-primary font-medium">{value}</span>
    </div>
  );
}

function Section({ title, icon: SectionIcon, children }: {
  title: string;
  icon: typeof Fingerprint;
  children: React.ReactNode;
}) {
  return (
    <div className="px-4 pb-5 mt-4">
      <div className="flex items-center gap-2 mb-3">
        <Icon icon={SectionIcon} size={14} className="text-text-secondary" />
        <span className="text-xs font-medium text-text-secondary uppercase tracking-wider">
          {title}
        </span>
      </div>
      {children}
    </div>
  );
}
