"use client";

import { useState, useCallback } from "react";
import { useAuthStore } from "@shared/stores/auth-store";
import { useSettingsStore } from "@shared/stores/settings-store";
import { copyToClipboard } from "@shared/lib/clipboard";
import { UserAvatar } from "@shared/ui/user-avatar";
import { Icon } from "@shared/ui/icon";
import { Button } from "@shared/ui/button";
import { Fingerprint, Copy, Check, Pencil, QrCode } from "lucide-react";
import { SafeName } from "@shared/ui/safe-text";
import { QrShareModal } from "./qr-share-modal";

export function ProfileIdentity() {
  const fingerprint = useAuthStore((s) => s.fingerprint) ?? "";
  const { displayName, setDisplayName } = useSettingsStore();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(displayName);
  const [copied, setCopied] = useState(false);
  const [qrOpen, setQrOpen] = useState(false);

  const handleSave = useCallback(() => {
    setDisplayName(draft.trim());
    setEditing(false);
  }, [draft, setDisplayName]);

  const handleCopy = useCallback(async () => {
    await copyToClipboard(fingerprint);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [fingerprint]);

  return (
    <>
      <div className="flex flex-col items-center text-center">
        <UserAvatar size={96} />

        <div className="mt-4">
          {editing ? (
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={32}
                placeholder="Имя"
                autoComplete="off"
                spellCheck={false}
                data-lpignore="true"
                data-form-type="other"
                className="bg-[var(--bg-tertiary)] rounded px-3 py-1.5 text-sm text-text-primary text-center
                           border border-nova-smoke/50 focus:border-[var(--accent-color)]/50 focus:outline-none"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleSave();
                  if (e.key === "Escape") setEditing(false);
                }}
              />
              <Button onClick={handleSave} className="text-xs px-3 py-1.5">
                Сохранить
              </Button>
            </div>
          ) : (
            <div className="flex items-center gap-2 justify-center">
              <SafeName sanitized className="text-lg font-medium text-text-primary">
                {displayName}
              </SafeName>
              <button
                onClick={() => {
                  setDraft(displayName);
                  setEditing(true);
                }}
                className="p-2.5 rounded hover:bg-[var(--bg-tertiary)] transition-colors"
              >
                <Icon icon={Pencil} size={14} className="text-text-disabled" />
              </button>
            </div>
          )}
          <p className="text-xs text-text-disabled mt-1">
            Видно только вашим E2E-контактам
          </p>
        </div>

        <div className="mt-4 w-full max-w-sm">
          <div className="flex items-center gap-2 surface-elevated p-3">
            <Icon icon={Fingerprint} size={16} className="text-[var(--accent-color)] shrink-0" />
            <span className="font-mono text-sm text-[var(--accent-color)] truncate flex-1">
              {fingerprint}
            </span>
            <button
              onClick={handleCopy}
              className="p-2.5 rounded hover:bg-[var(--bg-tertiary)] transition-colors shrink-0"
              title="Скопировать"
            >
              <Icon
                icon={copied ? Check : Copy}
                size={14}
                className={copied ? "text-nova-mint" : "text-text-disabled"}
              />
            </button>
            <button
              onClick={() => setQrOpen(true)}
              className="p-2.5 rounded hover:bg-[var(--bg-tertiary)] transition-colors shrink-0"
              title="QR-код"
            >
              <Icon icon={QrCode} size={14} className="text-text-disabled" />
            </button>
          </div>
        </div>
      </div>

      <QrShareModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        fingerprint={fingerprint}
      />
    </>
  );
}
