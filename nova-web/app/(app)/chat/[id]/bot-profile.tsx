"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { Icon } from "@shared/ui/icon";
import { ContactAvatar } from "@shared/ui/user-avatar";
import { useChatStore } from "@shared/stores/chat-store";
import {
  X,
  Bot,
  ShieldCheck,
  Info,
  OctagonX,
  FileText,
} from "lucide-react";

interface BotProfileProps {
  chatId: string;
  onClose: () => void;
}

export function BotProfile({ chatId, onClose }: BotProfileProps) {
  const botId = chatId;
  const router = useRouter();
  const stopBot = useChatStore((s) => s.stopBot);

  const description = "Автоматизированный бот Koto Messenger";
  const ownerFingerprint = "a1b2c3d4e5f67890abcdef1234567890";

  const handleStopAndBlock = useCallback(async () => {
    await stopBot(botId);
    onClose();
    router.push("/chat");
  }, [botId, stopBot, onClose, router]);

  return (
    <aside
      className="w-detail shrink-0 flex flex-col overflow-hidden bg-[var(--bg-secondary)]"
      style={{ boxShadow: "-1px 0 0 var(--border-primary)" }}
    >
      <header className="h-14 px-4 flex items-center justify-between shrink-0">
        <span className="text-sm font-medium text-text-primary">Bot Profile</span>
        <button
          onClick={onClose}
          className="p-1.5 rounded hover:bg-[var(--bg-tertiary)] transition-colors"
        >
          <Icon icon={X} size={16} className="text-text-secondary" />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto">
        <div className="flex flex-col items-center py-6 px-4">
          <div className="relative">
            <ContactAvatar fingerprint={botId} size={72} />
            <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-[var(--accent-color)]/20 border-2 border-nova-obsidian flex items-center justify-center">
              <Icon icon={Bot} size={14} className="text-[var(--accent-color)]" />
            </span>
          </div>
          <span className="text-sm font-medium text-text-primary mt-3">
            {botId}
          </span>
          <span className="text-xs text-[var(--accent-color)] mt-0.5">Бот</span>
        </div>

        <Section title="О боте" icon={FileText}>
          <div className="surface p-3">
            <p className="text-xs text-text-secondary leading-relaxed">{description}</p>
          </div>
        </Section>

        <Section title="Информация" icon={Info}>
          <div className="surface p-3">
            <div className="flex flex-col gap-2">
              <div>
                <span className="text-xs text-text-disabled">Bot ID</span>
                <p className="font-mono text-xs text-text-primary break-all mt-0.5">{botId}</p>
              </div>
              <div>
                <span className="text-xs text-text-disabled">Владелец</span>
                <p className="font-mono text-xs text-text-primary break-all mt-0.5">
                  {ownerFingerprint.slice(0, 16)}...
                </p>
              </div>
            </div>
          </div>
        </Section>

        <Section title="Безопасность" icon={ShieldCheck}>
          <div className="surface p-3 border-nova-mint/30">
            <div className="flex items-center gap-2 mb-2">
              <Icon icon={ShieldCheck} size={14} className="text-nova-mint" />
              <span className="text-xs font-medium text-nova-mint">Изолированный доступ</span>
            </div>
            <p className="text-xs text-text-disabled leading-relaxed">
              Бот не имеет доступа к вашим ключам шифрования.
              Все сообщения боту передаются через изолированный канал.
            </p>
          </div>
        </Section>

        <div className="px-4 pb-5">
          <button
            onClick={handleStopAndBlock}
            className="w-full py-3 rounded-lg flex items-center justify-center gap-2
              text-nova-red text-sm font-medium
              hover:bg-nova-red/10 active:bg-nova-red/15 transition-colors"
          >
            <Icon icon={OctagonX} size={16} />
            Остановить и заблокировать
          </button>
          <p className="text-xs text-text-disabled mt-2 text-center leading-relaxed">
            Удалит историю чата и заблокирует бота
          </p>
        </div>
      </div>
    </aside>
  );
}

function Section({
  title,
  icon: SectionIcon,
  children,
}: {
  title: string;
  icon: typeof Info;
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
