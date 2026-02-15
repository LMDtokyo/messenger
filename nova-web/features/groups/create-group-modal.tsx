"use client";

import { useState, useCallback, useMemo, useEffect } from "react";
import { motion } from "framer-motion";
import { Modal } from "@shared/ui/modal";
import { FractalAvatar } from "@shared/ui/fractal-avatar";
import { Button } from "@shared/ui/button";
import { Icon } from "@shared/ui/icon";
import { Users, Check, Shield, Search, UserX } from "lucide-react";
import { SafeName } from "@shared/ui/safe-text";
import { useContactsStore } from "@shared/stores/contacts-store";
import { useGroupStore } from "@shared/stores/group-store";

interface CreateGroupModalProps {
  open: boolean;
  onClose: () => void;
  onCreate?: (name: string, members: string[]) => void;
}

function pluralMembers(n: number): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return `${n} участник`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return `${n} участника`;
  return `${n} участников`;
}

export function CreateGroupModal({ open, onClose, onCreate }: CreateGroupModalProps) {
  const [name, setName] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");

  const contacts = useContactsStore((s) => s.contacts);
  const isLoaded = useContactsStore((s) => s.isLoaded);
  const loadContacts = useContactsStore((s) => s.loadContacts);

  useEffect(() => {
    if (open && !isLoaded) loadContacts();
  }, [open, isLoaded, loadContacts]);

  const contactList = useMemo(() => Array.from(contacts.values()), [contacts]);

  const filtered = useMemo(() => {
    if (!search.trim()) return contactList;
    const q = search.toLowerCase();
    return contactList.filter(
      (c) =>
        c.displayName.toLowerCase().includes(q) ||
        c.fingerprint.toLowerCase().includes(q)
    );
  }, [contactList, search]);

  const toggleMember = useCallback((fp: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(fp)) next.delete(fp);
      else next.add(fp);
      return next;
    });
  }, []);

  const createGroupApi = useGroupStore((s) => s.createGroup);
  const groupFingerprint = name || Array.from(selected).join("");

  const handleCreate = useCallback(async () => {
    if (!name.trim() || selected.size === 0) return;
    const members = Array.from(selected);
    try {
      await createGroupApi(name.trim(), "", members);
    } catch {
      // fallback
    }
    onCreate?.(name.trim(), members);
    setName("");
    setSelected(new Set());
    setSearch("");
    onClose();
  }, [name, selected, createGroupApi, onCreate, onClose]);

  const handleClose = useCallback(() => {
    setName("");
    setSelected(new Set());
    setSearch("");
    onClose();
  }, [onClose]);

  return (
    <Modal open={open} onClose={handleClose} title="Создать группу">
      <div className="space-y-5">
        <div className="flex items-center gap-4">
          <motion.div
            key={groupFingerprint}
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.2 }}
          >
            <FractalAvatar fingerprint={groupFingerprint || "new"} size={48} />
          </motion.div>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Название группы"
            maxLength={40}
            autoComplete="off"
            spellCheck={false}
            data-lpignore="true"
            data-form-type="other"
            className="flex-1 bg-[var(--bg-tertiary)] rounded px-3 py-2 text-sm text-text-primary
                       border border-nova-smoke/50 focus:border-nova-cyan/50 focus:outline-none"
          />
        </div>

        <div>
          <div className="flex items-center gap-2 mb-3">
            <Icon icon={Users} size={14} className="text-text-secondary" />
            <span className="text-xs text-text-secondary">
              Участники ({selected.size})
            </span>
          </div>

          {contactList.length > 3 && (
            <div className="relative mb-2">
              <Icon
                icon={Search}
                size={12}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-text-disabled"
              />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Поиск контактов..."
                autoComplete="off"
                spellCheck={false}
                data-lpignore="true"
                data-form-type="other"
                className="w-full bg-[var(--bg-tertiary)]/60 rounded pl-7 pr-3 py-1.5
                           text-xs text-text-primary placeholder:text-text-disabled
                           focus:outline-none focus:ring-1 focus:ring-[var(--accent-color)]/30"
              />
            </div>
          )}

          <div className="space-y-1 max-h-48 overflow-y-auto">
            {contactList.length === 0 ? (
              <div className="flex flex-col items-center py-6">
                <Icon icon={UserX} size={24} className="text-text-disabled mb-2" />
                <span className="text-xs text-text-disabled">
                  Нет контактов
                </span>
                <span className="text-xs text-text-disabled mt-1">
                  Добавьте контакты через fingerprint или QR
                </span>
              </div>
            ) : filtered.length === 0 ? (
              <div className="py-4 text-center">
                <span className="text-xs text-text-disabled">
                  Нет совпадений для &quot;{search}&quot;
                </span>
              </div>
            ) : (
              filtered.map((contact) => {
                const isSelected = selected.has(contact.fingerprint);
                return (
                  <button
                    key={contact.fingerprint}
                    onClick={() => toggleMember(contact.fingerprint)}
                    className={`w-full flex items-center gap-3 p-2.5 rounded transition-colors ${
                      isSelected
                        ? "bg-[var(--accent-color)]/10 border border-[var(--accent-color)]/30"
                        : "hover:bg-[var(--bg-tertiary)]/60 border border-transparent"
                    }`}
                  >
                    <FractalAvatar fingerprint={contact.fingerprint} size={32} />
                    <div className="flex-1 min-w-0 text-left">
                      <SafeName sanitized className="text-sm text-text-primary block truncate" fallback={contact.fingerprint.slice(0, 8)}>
                        {contact.displayName}
                      </SafeName>
                      {contact.displayName && (
                        <span className="text-xs text-text-disabled font-mono truncate block">
                          {contact.fingerprint.slice(0, 12)}...
                        </span>
                      )}
                    </div>
                    {contact.verified && (
                      <Icon icon={Shield} size={12} className="text-nova-mint shrink-0" />
                    )}
                    {isSelected && (
                      <motion.div
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        transition={{ type: "spring", stiffness: 400, damping: 20 }}
                      >
                        <Icon icon={Check} size={16} className="text-[var(--accent-color)]" />
                      </motion.div>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 p-3 surface rounded text-xs text-text-disabled">
          <Icon icon={Shield} size={12} className="text-nova-mint shrink-0" />
          <span>Группа будет использовать MLS протокол для E2E-шифрования</span>
        </div>

        <Button
          onClick={handleCreate}
          disabled={!name.trim() || selected.size === 0}
          className="w-full"
        >
          Создать группу ({pluralMembers(selected.size)})
        </Button>
      </div>
    </Modal>
  );
}
