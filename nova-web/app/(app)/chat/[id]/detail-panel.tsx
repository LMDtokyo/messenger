"use client";

import { useEffect, useMemo, useState, useCallback } from "react";
import { Icon } from "@shared/ui/icon";
import { ContactAvatar } from "@shared/ui/user-avatar";
import {
  X,
  Fingerprint,
  ShieldCheck,
  ShieldAlert,
  Monitor,
  Image,
  Lock,
  Loader2,
} from "lucide-react";
import { useContactsStore } from "@shared/stores/contacts-store";
import { usePresenceStore } from "@shared/stores/presence-store";
import { useAuthStore } from "@shared/stores/auth-store";
import { useChatStore } from "@shared/stores/chat-store";
import { getAttachmentBlob } from "@shared/lib/db";
import { api } from "@shared/lib/api";
import type { Attachment } from "@entities/message/types";
import { BotProfile } from "./bot-profile";

interface DetailPanelProps {
  chatId: string;
  isBot?: boolean;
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

function formatLastSeen(ts: number): string {
  const tsMs = ts < 1e12 ? ts * 1000 : ts;
  const diff = Date.now() - tsMs;
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "только что";
  if (mins < 60) return `${mins}м назад`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}ч назад`;
  const days = Math.floor(hours / 24);
  return `${days}д назад`;
}

export function DetailPanel({ chatId, isBot, onClose }: DetailPanelProps) {
  if (isBot) return <BotProfile chatId={chatId} onClose={onClose} />;
  return <UserDetailPanel chatId={chatId} onClose={onClose} />;
}

function UserDetailPanel({ chatId, onClose }: { chatId: string; onClose: () => void }) {
  const contacts = useContactsStore((s) => s.contacts);
  const contact = contacts.get(chatId.toLowerCase());
  const updateContact = useContactsStore((s) => s.updateContact);

  const fullFp = useMemo(() => {
    const lower = chatId.toLowerCase();
    if (lower.length >= 32) return lower;
    for (const fp of contacts.keys()) {
      if (fp.startsWith(lower)) return fp;
    }
    return lower;
  }, [chatId, contacts]);

  const presence = usePresenceStore((s) => s.statuses.get(fullFp));
  const fetchStatus = usePresenceStore((s) => s.fetchStatus);
  const myFingerprint = useAuthStore((s) => s.fingerprint) ?? "";
  const messages = useChatStore((s) => s.messages.get(chatId));

  const displayName = contact?.displayName || chatId.slice(0, 8);
  const isOnline = presence?.online ?? false;
  const isVerified = contact?.verified ?? false;

  useEffect(() => {
    if (fullFp.length < 32) return;
    fetchStatus(fullFp);
  }, [fullFp, fetchStatus]);

  const safetyNumber = useMemo(
    () => computeSafetyNumber(myFingerprint, contact?.publicKey ?? chatId),
    [myFingerprint, contact?.publicKey, chatId],
  );

  const sharedMedia = useMemo(() => {
    if (!messages) return [];
    const images: Attachment[] = [];
    for (const msg of messages) {
      if (!msg.attachments) continue;
      for (const att of msg.attachments) {
        if (att.mimeType.startsWith("image/")) images.push(att);
      }
    }
    return images;
  }, [messages]);

  const statusText = isOnline
    ? "В сети"
    : presence?.lastSeen && presence.lastSeen > 0
      ? `Был(а) ${formatLastSeen(presence.lastSeen)}`
      : "Не в сети";

  const handleToggleVerified = useCallback(() => {
    if (!contact) return;
    updateContact({ ...contact, verified: !isVerified });
  }, [contact, isVerified, updateContact]);

  return (
    <aside
      className="w-detail shrink-0 flex flex-col overflow-hidden bg-[var(--bg-secondary)]"
      style={{ borderLeft: "1px solid var(--border-primary)" }}
    >
      <header className="h-14 px-4 flex items-center justify-between shrink-0">
        <span className="text-sm font-medium text-text-primary">Профиль</span>
        <button
          onClick={onClose}
          className="p-1.5 rounded hover:bg-[var(--bg-tertiary)] transition-colors"
        >
          <Icon icon={X} size={16} className="text-text-secondary" />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto">
        <div className="flex flex-col items-center py-6 px-4">
          <ContactAvatar
            fingerprint={chatId}
            avatarUrl={contact?.avatarUrl}
            size={72}
            verified={isVerified}
          />
          <span className="text-sm font-medium text-text-primary mt-3">
            {displayName}
          </span>
          <span className={`text-xs mt-0.5 ${isOnline ? "text-nova-mint" : "text-text-secondary"}`}>
            {statusText}
          </span>
        </div>

        <Section title="Верификация" icon={isVerified ? ShieldCheck : ShieldAlert}>
          <div className="surface p-3 mb-3">
            <div className="flex items-center gap-2 mb-1.5">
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
                ? "Вы подтвердили личность контакта через Safety Number."
                : "Сравните Safety Numbers лично или через доверенный канал."}
            </p>
          </div>
          <button
            onClick={handleToggleVerified}
            className={`w-full py-2 rounded-lg text-xs font-medium transition-all ${
              isVerified
                ? "bg-[var(--bg-tertiary)] text-text-secondary hover:bg-[var(--bg-tertiary)]/80"
                : "bg-[var(--accent-color)] text-[var(--bg-primary)] hover:brightness-110"
            }`}
          >
            {isVerified ? "Снять верификацию" : "Отметить как верифицированный"}
          </button>
        </Section>

        <Section title="Safety Number" icon={Fingerprint}>
          <div className="surface p-3">
            <p className="font-mono text-xs text-[var(--accent-color)] leading-relaxed tracking-widest break-all">
              {safetyNumber}
            </p>
          </div>
          <p className="text-xs text-text-disabled mt-2 leading-relaxed">
            Если число изменится — переверифицируйте контакт.
          </p>
        </Section>

        <Section title="Присутствие" icon={Monitor}>
          <div className="surface p-3">
            <div className="flex items-center gap-3">
              <div className="relative">
                <Icon icon={Monitor} size={16} className="text-text-secondary" />
                <span
                  className={`absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full border border-[var(--bg-secondary)] ${
                    isOnline ? "bg-nova-mint" : "bg-text-disabled"
                  }`}
                />
              </div>
              <div className="flex-1 min-w-0">
                <span className="text-xs text-text-primary block truncate">
                  {displayName}
                </span>
                <span className="text-xs text-text-disabled">{statusText}</span>
              </div>
            </div>
          </div>
        </Section>

        <Section title="Зашифрованные медиа" icon={Image}>
          {sharedMedia.length > 0 ? (
            <div className="grid grid-cols-3 gap-1">
              {sharedMedia.map((att) => (
                <MediaThumb key={att.id} attachment={att} />
              ))}
            </div>
          ) : (
            <div className="surface p-3">
              <div className="flex items-center gap-2 text-text-disabled">
                <Icon icon={Lock} size={14} />
                <span className="text-xs">Нет общих медиафайлов</span>
              </div>
            </div>
          )}
        </Section>
      </div>
    </aside>
  );
}

async function resolveUrl(att: Attachment): Promise<string | null> {
  const cached = await getAttachmentBlob(att.id);
  if (cached) return URL.createObjectURL(cached);
  if (att.mediaId) {
    try {
      const { downloadUrl } = await api.media.requestDownload(att.mediaId);
      const resp = await fetch(downloadUrl);
      if (!resp.ok) return null;
      return URL.createObjectURL(await resp.blob());
    } catch {
      return null;
    }
  }
  return null;
}

function MediaThumb({ attachment }: { attachment: Attachment }) {
  const [src, setSrc] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let revoked = false;
    setLoading(true);
    resolveUrl(attachment).then((url) => {
      if (revoked) return;
      setSrc(url);
      setLoading(false);
    });
    return () => {
      revoked = true;
      if (src?.startsWith("blob:")) URL.revokeObjectURL(src);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attachment.id, attachment.mediaId]);

  if (loading || !src) {
    return (
      <div className="aspect-square bg-[var(--bg-tertiary)] rounded flex items-center justify-center">
        {loading
          ? <Icon icon={Loader2} size={12} className="text-text-disabled animate-spin" />
          : <Icon icon={Lock} size={12} className="text-text-disabled" />}
      </div>
    );
  }

  return (
    <div
      className="aspect-square rounded overflow-hidden bg-[var(--bg-tertiary)]"
      style={{
        backgroundImage: `url(${src})`,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }}
    />
  );
}

function Section({
  title,
  icon: SectionIcon,
  children,
}: {
  title: string;
  icon: typeof Fingerprint;
  children: React.ReactNode;
}) {
  return (
    <div className="px-4 pb-5">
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
