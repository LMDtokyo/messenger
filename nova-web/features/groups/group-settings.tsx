"use client";

import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { FractalAvatar } from "@shared/ui/fractal-avatar";
import { Icon } from "@shared/ui/icon";
import { Button } from "@shared/ui/button";
import { copyToClipboard } from "@shared/lib/clipboard";
import {
  Users,
  Link2,
  Copy,
  Check,
  Crown,
  UserMinus,
  Shield,
  RefreshCw,
  Phone,
} from "lucide-react";
import { useGroupCallStore } from "@shared/stores/group-call-store";
import { useGroupStore } from "@shared/stores/group-store";

function pluralGroupMembers(n: number): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return `${n} участник`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return `${n} участника`;
  return `${n} участников`;
}

interface GroupMember {
  fingerprint: string;
  name: string;
  role: "admin" | "member";
  online: boolean;
}

interface GroupSettingsProps {
  groupId: string;
  groupName: string;
  members: GroupMember[];
  onRemoveMember: (fingerprint: string) => void;
  onGenerateInvite: () => void;
}

function generateInviteId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(8)))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function GroupSettings({
  groupId,
  groupName,
  members,
  onRemoveMember,
  onGenerateInvite,
}: GroupSettingsProps) {
  const [copied, setCopied] = useState(false);
  const [inviteLink, setInviteLink] = useState(() => `nova://invite/g/${generateInviteId()}`);
  const [removingFp, setRemovingFp] = useState<string | null>(null);
  const [includeHistory, setIncludeHistory] = useState(false);

  const createInviteApi = useGroupStore((s) => s.createInvite);
  const removeMemberApi = useGroupStore((s) => s.removeMember);

  const handleCopy = useCallback(async () => {
    await copyToClipboard(inviteLink);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [inviteLink]);

  const handleRegenerate = useCallback(async () => {
    try {
      const inviteId = await createInviteApi(groupId, includeHistory, 100);
      setInviteLink(`nova://invite/g/${inviteId}`);
    } catch {
      setInviteLink(`nova://invite/g/${generateInviteId()}`);
    }
    onGenerateInvite();
  }, [groupId, includeHistory, createInviteApi, onGenerateInvite]);

  const handleRemove = useCallback(
    async (fp: string) => {
      setRemovingFp(fp);
      try {
        await removeMemberApi(groupId, fp);
      } catch {
        // fallback
      }
      onRemoveMember(fp);
      setRemovingFp(null);
    },
    [groupId, removeMemberApi, onRemoveMember]
  );

  const groupCallStatus = useGroupCallStore((s) => s.status);
  const joinCall = useGroupCallStore((s) => s.joinCall);

  const handleStartCall = useCallback(() => {
    if (groupCallStatus !== "idle") return;
    const roomId = crypto.randomUUID();
    joinCall(groupId, groupName, roomId);
  }, [groupId, groupName, groupCallStatus, joinCall]);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <FractalAvatar fingerprint={groupId} size={56} />
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-medium text-text-primary">{groupName}</h3>
          <span className="text-xs text-text-secondary">
            {pluralGroupMembers(members.length)}
          </span>
        </div>
        <button
          onClick={handleStartCall}
          disabled={groupCallStatus !== "idle"}
          className="p-2.5 rounded-xl bg-nova-mint/10 hover:bg-nova-mint/20 transition-colors disabled:opacity-40"
        >
          <Icon icon={Phone} size={18} className="text-nova-mint" />
        </button>
      </div>

      <Section title="Анонимная ссылка-приглашение" icon={Link2}>
        <div className="surface p-3 space-y-3">
          <div className="flex items-center gap-2">
            <code className="flex-1 text-xs font-mono text-[var(--accent-color)] truncate">
              {inviteLink}
            </code>
            <button
              onClick={handleCopy}
              className="p-1.5 rounded hover:bg-[var(--bg-tertiary)] transition-colors shrink-0"
            >
              <Icon
                icon={copied ? Check : Copy}
                size={14}
                className={copied ? "text-nova-mint" : "text-text-secondary"}
              />
            </button>
          </div>
          <Button
            variant="ghost"
            onClick={handleRegenerate}
            className="w-full text-xs flex items-center justify-center gap-2"
          >
            <Icon icon={RefreshCw} size={12} />
            Перегенерировать
          </Button>
        </div>
        <label className="flex items-center gap-2 mt-2 cursor-pointer">
            <input
              type="checkbox"
              checked={includeHistory}
              onChange={(e) => setIncludeHistory(e.target.checked)}
              className="accent-[var(--accent-color)]"
            />
            <span className="text-xs text-text-secondary">
              Показать последние 100 сообщений новым участникам
            </span>
          </label>
        <p className="text-xs text-text-disabled mt-2 leading-relaxed">
          Ссылка анонимна — сервер не может связать её с вашей личностью.
        </p>
      </Section>

      <Section title="Участники" icon={Users}>
        <div className="space-y-1">
          <AnimatePresence>
            {members.map((member) => (
              <motion.div
                key={member.fingerprint}
                layout
                initial={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                transition={{ duration: 0.25 }}
                className="overflow-hidden"
              >
                <div
                  className={`flex items-center gap-3 p-2.5 rounded transition-colors ${
                    removingFp === member.fingerprint
                      ? "bg-nova-red/5"
                      : "hover:bg-[var(--bg-tertiary)]/40"
                  }`}
                >
                  <div className="relative shrink-0">
                    <FractalAvatar fingerprint={member.fingerprint} size={32} />
                    {member.online && (
                      <span className="absolute -bottom-0.5 -right-0.5 w-2 h-2 rounded-full bg-nova-mint border border-[var(--bg-primary)]" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm text-text-primary truncate">
                        {member.name}
                      </span>
                      {member.role === "admin" && (
                        <Icon icon={Crown} size={12} className="text-nova-amber shrink-0" />
                      )}
                    </div>
                    <span className="text-xs text-text-disabled font-mono">
                      {member.fingerprint.slice(0, 8)}
                    </span>
                  </div>

                  {member.role !== "admin" && (
                    <button
                      onClick={() => handleRemove(member.fingerprint)}
                      className="p-1.5 rounded hover:bg-nova-red/10 transition-colors"
                    >
                      <Icon icon={UserMinus} size={14} className="text-text-secondary hover:text-nova-red" />
                    </button>
                  )}
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </Section>

      <div className="flex items-center gap-2 p-3 surface rounded text-xs text-text-disabled">
        <Icon icon={Shield} size={12} className="text-nova-mint shrink-0" />
        <span>MLS протокол — прямая секретность для всех участников группы</span>
      </div>
    </div>
  );
}

function Section({
  title,
  icon: SectionIcon,
  children,
}: {
  title: string;
  icon: typeof Users;
  children: React.ReactNode;
}) {
  return (
    <div>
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
