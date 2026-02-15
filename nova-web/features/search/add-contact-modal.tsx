"use client";

import { useState, useCallback } from "react";
import { motion } from "framer-motion";
import { Modal } from "@shared/ui/modal";
import { FractalAvatar } from "@shared/ui/fractal-avatar";
import { Button } from "@shared/ui/button";
import { Icon } from "@shared/ui/icon";
import { QrCode, Fingerprint, ShieldCheck } from "lucide-react";
import { QrScanner } from "./qr-scanner";
import { useContactsStore } from "@shared/stores/contacts-store";

interface AddContactModalProps {
  open: boolean;
  onClose: () => void;
  onAdd: (fingerprint: string) => void;
}

type Tab = "fingerprint" | "qr";

export function AddContactModal({ open, onClose, onAdd }: AddContactModalProps) {
  const [tab, setTab] = useState<Tab>("fingerprint");
  const [input, setInput] = useState("");
  const [preview, setPreview] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);

  const contacts = useContactsStore((s) => s.contacts);
  const isValid = /^[a-f0-9]{64}$/i.test(input.trim());
  const alreadyAdded = isValid && contacts.has(input.trim().toLowerCase());

  const handlePreview = useCallback(() => {
    if (isValid) setPreview(true);
  }, [isValid]);

  const handleAdd = useCallback(() => {
    if (!isValid) return;
    onAdd(input.trim().toLowerCase());
    setInput("");
    setPreview(false);
    onClose();
  }, [input, isValid, onAdd, onClose]);

  const handleClose = useCallback(() => {
    setInput("");
    setPreview(false);
    setTab("fingerprint");
    onClose();
  }, [onClose]);

  return (
    <Modal open={open} onClose={handleClose} title="Добавить контакт">
      <div className="space-y-5">
        <div className="flex gap-1 p-1 bg-[var(--bg-tertiary)] rounded">
          <TabButton
            active={tab === "fingerprint"}
            onClick={() => setTab("fingerprint")}
            icon={Fingerprint}
            label="Отпечаток"
          />
          <TabButton
            active={tab === "qr"}
            onClick={() => setTab("qr")}
            icon={QrCode}
            label="QR-код"
          />
        </div>

        {tab === "fingerprint" ? (
          <div className="space-y-4">
            <div>
              <label className="text-xs text-text-secondary block mb-2">
                Введите fingerprint публичного ключа
              </label>
              <input
                type="text"
                value={input}
                onChange={(e) => {
                  setInput(e.target.value);
                  setPreview(false);
                }}
                placeholder="a1b2c3d4e5f6..."
                autoComplete="off"
                spellCheck={false}
                data-lpignore="true"
                data-form-type="other"
                className="w-full bg-[var(--bg-tertiary)] rounded px-3 py-2.5 text-sm text-[var(--accent-color)]
                           font-mono border border-nova-smoke/50 focus:border-nova-cyan/50
                           focus:outline-none placeholder:text-text-disabled"
              />
              {input.trim() && !isValid && (
                <p className="text-xs text-nova-red mt-1.5">
                  Некорректный отпечаток — нужно 64 hex-символа
                </p>
              )}
            </div>

            {preview && isValid && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-center gap-3 p-3 surface rounded"
              >
                <FractalAvatar fingerprint={input.trim()} size={40} />
                <div className="flex-1 min-w-0">
                  <span className="text-xs text-text-secondary block">Превью</span>
                  <span className="text-xs text-[var(--accent-color)] font-mono truncate block">
                    {input.trim().slice(0, 16)}...
                  </span>
                </div>
                <Icon icon={ShieldCheck} size={16} className="text-nova-mint shrink-0" />
              </motion.div>
            )}

            {alreadyAdded && (
              <p className="text-xs text-nova-amber">
                Этот контакт уже добавлен
              </p>
            )}

            {!preview ? (
              <Button
                onClick={handlePreview}
                disabled={!isValid || alreadyAdded}
                className="w-full"
              >
                {alreadyAdded ? "Контакт уже добавлен" : "Проверить отпечаток"}
              </Button>
            ) : (
              <Button onClick={handleAdd} disabled={alreadyAdded} className="w-full">
                {alreadyAdded ? "Контакт уже добавлен" : "Добавить контакт"}
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <button
              onClick={() => setScannerOpen(true)}
              className="aspect-square max-w-[200px] mx-auto w-full bg-[var(--bg-tertiary)] rounded-lg flex flex-col items-center justify-center gap-3
                         hover:bg-[var(--bg-tertiary)]/70 transition-colors border border-dashed border-nova-smoke/40"
            >
              <Icon icon={QrCode} size={48} className="text-[var(--accent-color)]/60" />
              <span className="text-xs text-text-secondary">Открыть сканер</span>
            </button>
            <p className="text-xs text-text-disabled text-center leading-relaxed">
              Отсканируйте QR-код контакта<br />
              или используйте ввод fingerprint.
            </p>
          </div>
        )}

        <QrScanner
          open={scannerOpen}
          onClose={() => setScannerOpen(false)}
          onScan={(fp) => {
            setInput(fp);
            setTab("fingerprint");
            setScannerOpen(false);
          }}
          onManualInput={() => setTab("fingerprint")}
        />

        <div className="flex items-center gap-2 p-3 surface rounded text-xs text-text-disabled">
          <Icon icon={ShieldCheck} size={12} className="text-nova-mint shrink-0" />
          <span>Контакт будет верифицирован после сравнения Safety Number</span>
        </div>
      </div>
    </Modal>
  );
}

function TabButton({
  active,
  onClick,
  icon: TabIcon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: typeof Fingerprint;
  label: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded text-xs transition-colors ${
        active
          ? "bg-[var(--bg-secondary)] text-text-primary"
          : "text-text-secondary hover:text-text-primary"
      }`}
    >
      <Icon icon={TabIcon} size={14} />
      {label}
    </button>
  );
}
