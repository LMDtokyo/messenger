"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { Icon } from "@shared/ui/icon";
import { Send, Timer, EyeOff, X, Play, Reply, Image as ImageIcon, Mic } from "lucide-react";
import { clsx } from "clsx";
import { useChatStore, isSavedChat } from "@shared/stores/chat-store";
import { useAuthStore } from "@shared/stores/auth-store";
import { useContactsStore } from "@shared/stores/contacts-store";
import { novaWs } from "@shared/lib/ws";
import type { SpoilerMark } from "@entities/message/types";
import { CommandMenu } from "./command-menu";
import { formatSize, fileIcon } from "./chat-input-utils";
import { ChatInputToolbar } from "./chat-input-toolbar";
import { useVoiceRecorder } from "@shared/hooks/use-voice-recorder";
import { VoiceRecorderUI } from "@features/chat/voice-recorder-ui";
import { isBotId } from "@shared/config/novafather";
import { getBotCommands, fetchBotCommands } from "@shared/config/bot-commands";
import type { BotCommand } from "@shared/config/bot-commands";

interface ChatInputProps {
  chatId: string;
}

const MAX_FILES = 10;
const MAX_FILE_SIZE = 50 * 1024 * 1024;

export function ChatInput({ chatId }: ChatInputProps) {
  const [text, setText] = useState("");
  const [disappearTimer, setDisappearTimer] = useState(0);
  const [spoilerMarks, setSpoilerMarks] = useState<SpoilerMark[]>([]);
  const [files, setFiles] = useState<File[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [botCommands, setBotCommands] = useState<BotCommand[]>(() => getBotCommands(chatId));
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const sendMessage = useChatStore((s) => s.sendMessage);
  const replyingTo = useChatStore((s) => s.replyingTo);
  const setReplyingTo = useChatStore((s) => s.setReplyingTo);
  const chatPreviews = useChatStore((s) => s.chatPreviews);
  const pendingBotStart = useChatStore((s) => s.pendingBotStart);
  const startBotConversation = useChatStore((s) => s.startBotConversation);
  const botConversations = useChatStore((s) => s.botConversations);
  const chatLoaded = useChatStore((s) => s.messages.has(chatId));
  const myFingerprint = useAuthStore((s) => s.fingerprint);
  const saved = isSavedChat(chatId);
  const chatPreview = chatPreviews.find((p) => p.chatId === chatId || p.chatId.startsWith(chatId) || chatId.startsWith(p.chatId));
  const isBot = chatPreview?.isBot ?? false;
  const isBotChat = isBot || isBotId(chatId);
  const botPending = pendingBotStart === chatId;
  const botStarted = botConversations.has(chatId);
  const [recorderState, recorderActions] = useVoiceRecorder();
  const isRecording = recorderState.status === "recording";

  useEffect(() => {
    if (!isBotChat) return;
    fetchBotCommands(chatId).then(setBotCommands);
  }, [chatId, isBotChat]);

  useEffect(() => {
    if (replyingTo) textareaRef.current?.focus();
  }, [replyingTo]);

  const typingTimer = useRef<ReturnType<typeof setTimeout>>(null);
  const sendTyping = useCallback(() => {
    if (isBotChat || saved) return;
    if (typingTimer.current) return;
    novaWs.sendText(JSON.stringify({ type: "typing", chatId }));
    typingTimer.current = setTimeout(() => { typingTimer.current = null; }, 2000);
  }, [chatId, isBotChat, saved]);

  const addFiles = useCallback((incoming: FileList | null) => {
    if (!incoming) return;
    const valid = Array.from(incoming).filter((f) => f.size <= MAX_FILE_SIZE);
    setFiles((prev) => [...prev, ...valid].slice(0, MAX_FILES));
  }, []);

  const removeFile = useCallback((index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const handleSend = useCallback(() => {
    const trimmed = text.trim();
    if (!trimmed && files.length === 0) return;
    const marks = spoilerMarks.length ? spoilerMarks : undefined;
    const preview = chatPreviews.find((p) =>
      p.chatId === chatId || p.chatId.startsWith(chatId) || chatId.startsWith(p.chatId)
    );
    const recipientFp = saved
      ? myFingerprint
      : preview?.fingerprint && preview.fingerprint.length >= 32
        ? preview.fingerprint
        : chatId.length >= 32 ? chatId : (preview?.fingerprint ?? chatId);
    if (!recipientFp) return;

    sendMessage(chatId, trimmed, recipientFp, {
      spoilerMarks: marks,
      attachments: files.length ? files : undefined,
      ttlSeconds: disappearTimer || undefined,
    });
    setText("");
    setSpoilerMarks([]);
    setFiles([]);
    setMenuOpen(false);
    if (textareaRef.current) textareaRef.current.style.height = "auto";
  }, [text, chatId, chatPreviews, sendMessage, spoilerMarks, saved, myFingerprint, files, disappearTimer, isBotChat]);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    },
    [handleSend],
  );

  const handleInput = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, []);

  const handleSpoilerToggle = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    const { selectionStart: start, selectionEnd: end } = el;
    if (start === end) return;
    const idx = spoilerMarks.findIndex((m) => m.start === start && m.end === end);
    if (idx >= 0) setSpoilerMarks((prev) => prev.filter((_, i) => i !== idx));
    else setSpoilerMarks((prev) => [...prev, { start, end, type: "text" }]);
  }, [spoilerMarks]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    addFiles(e.dataTransfer.files);
  }, [addFiles]);

  const handlePaste = useCallback((e: React.ClipboardEvent) => {
    if (e.clipboardData.files.length > 0) {
      e.preventDefault();
      addFiles(e.clipboardData.files);
    }
  }, [addFiles]);

  const handleBotStart = useCallback(async () => {
    if (!botConversations.has(chatId)) await startBotConversation(chatId);
    sendMessage(chatId, "/start", chatId);
  }, [chatId, sendMessage, startBotConversation, botConversations]);

  const handleCommandSelect = useCallback((cmd: string) => {
    sendMessage(chatId, cmd, chatId);
    setMenuOpen(false);
  }, [chatId, sendMessage]);

  const handleVoiceSend = useCallback(async () => {
    const result = await recorderActions.stop();
    if (!result) return;
    const vPreview = chatPreviews.find((p) =>
      p.chatId === chatId || p.chatId.startsWith(chatId) || chatId.startsWith(p.chatId)
    );
    const recipientFp = saved
      ? myFingerprint
      : vPreview?.fingerprint && vPreview.fingerprint.length >= 32
        ? vPreview.fingerprint
        : chatId.length >= 32 ? chatId : (vPreview?.fingerprint ?? chatId);
    if (!recipientFp) return;
    sendMessage(chatId, "", recipientFp, {
      attachments: [result.file],
      voiceMeta: { durationMs: result.durationMs, waveform: result.waveform },
      ttlSeconds: disappearTimer || undefined,
    });
  }, [recorderActions, chatId, chatPreviews, sendMessage, saved, myFingerprint, disappearTimer]);

  const canSend = text.trim().length > 0 || files.length > 0;
  const replyName = replyingTo
    ? replyingTo.senderFingerprint === myFingerprint
      ? "Вы"
      : useContactsStore.getState().contacts.get(replyingTo.senderFingerprint.toLowerCase())?.displayName
        || replyingTo.senderFingerprint.slice(0, 8)
    : "";
  const replyHasImage = replyingTo?.attachments?.some((a) => a.mimeType.startsWith("image/"));
  const replyPreview = replyingTo ? (replyingTo.content || (replyHasImage ? "Фото" : "Вложение")) : "";

  if (isBotChat && !chatLoaded) {
    return (
      <div
        className="shrink-0 h-[62px] bg-[var(--bg-secondary)]"
        style={{ boxShadow: "0 -1px 0 var(--border-primary)" }}
      />
    );
  }

  if (isBotChat && !botStarted) {
    return (
      <div className="shrink-0 px-4 py-3 bg-[var(--bg-secondary)]" style={{ boxShadow: "0 -1px 0 var(--border-primary)" }}>
        <button
          onClick={handleBotStart}
          disabled={botPending}
          className={clsx(
            "w-full py-3 rounded-lg font-medium text-sm transition-all flex items-center justify-center gap-2",
            botPending
              ? "bg-[var(--bg-tertiary)] text-text-disabled cursor-wait"
              : "bg-[var(--accent-color)] text-[var(--bg-primary)] hover:brightness-110 active:scale-[0.98]",
          )}
        >
          <Icon icon={Play} size={16} />
          {botPending ? "Запуск..." : "/start"}
        </button>
      </div>
    );
  }

  return (
    <div
      className="shrink-0 px-3 py-2 bg-[var(--bg-secondary)]"
      onDrop={handleDrop}
      onDragOver={(e) => e.preventDefault()}
    >
      {disappearTimer > 0 && (
        <div className="flex items-center gap-1.5 mb-2 px-1">
          <Icon icon={Timer} size={10} className="text-nova-amber" />
          <span className="text-xs text-nova-amber">Исчезнет: {disappearTimer}с</span>
        </div>
      )}
      {spoilerMarks.length > 0 && (
        <div className="flex items-center gap-1.5 mb-2 px-1">
          <Icon icon={EyeOff} size={10} className="text-nova-violet" />
          <span className="text-xs text-nova-violet">
            Спойлер: {spoilerMarks.length} {spoilerMarks.length === 1 ? "фрагмент" : "фрагмента"}
          </span>
        </div>
      )}
      {files.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-2 px-1">
          {files.map((f, i) => {
            const FIcon = fileIcon(f.type);
            return (
              <div key={`${f.name}-${i}`} className="flex items-center gap-1.5 px-2 py-1 rounded-xl bg-[var(--bg-tertiary)]/50 text-xs max-w-[200px]">
                <Icon icon={FIcon} size={12} className="text-text-secondary shrink-0" />
                <span className="truncate text-text-primary">{f.name}</span>
                <span className="text-text-disabled shrink-0">{formatSize(f.size)}</span>
                <button onClick={() => removeFile(i)} className="ml-0.5 p-0.5 rounded hover:bg-[var(--bg-tertiary)] transition-colors shrink-0">
                  <Icon icon={X} size={10} className="text-text-secondary" />
                </button>
              </div>
            );
          })}
        </div>
      )}
      {replyingTo && (
        <div className="flex items-center gap-2 mb-2">
          <div className="flex-1 flex items-start gap-1.5 px-2.5 py-1.5 rounded-lg border-l-2 border-[var(--accent-color)] min-w-0"
            style={{ background: "var(--accent-color-10)" }}
          >
            <Icon icon={Reply} size={14} className="text-[var(--accent-color)] mt-0.5 shrink-0 scale-x-[-1]" />
            <div className="flex-1 min-w-0">
              <div className="text-[11px] font-medium text-[var(--accent-color)] truncate">{replyName}</div>
              <div className="text-xs text-text-disabled truncate flex items-center gap-1">
                {replyHasImage && <Icon icon={ImageIcon} size={12} className="shrink-0" />}
                {replyPreview}
              </div>
            </div>
          </div>
          <button onClick={() => setReplyingTo(null)} className="p-1 rounded-lg hover:bg-[var(--bg-tertiary)] transition-colors shrink-0">
            <Icon icon={X} size={16} className="text-text-secondary" />
          </button>
        </div>
      )}

      <div
        className="relative flex items-end gap-2 p-2 rounded-xl"
        style={{ background: "var(--bg-tertiary)", border: "1px solid var(--border-primary)" }}
      >
        {isBotChat ? (
          <CommandMenu
            open={menuOpen}
            onToggle={() => setMenuOpen((v) => !v)}
            commands={botCommands}
            filter={text}
            onSelect={handleCommandSelect}
          />
        ) : (
          <ChatInputToolbar
            files={files}
            spoilerCount={spoilerMarks.length}
            disappearTimer={disappearTimer}
            onAddFiles={addFiles}
            onSpoilerToggle={handleSpoilerToggle}
            onTimerChange={setDisappearTimer}
          />
        )}

        {isRecording ? (
          <VoiceRecorderUI
            durationMs={recorderState.durationMs}
            waveform={recorderState.waveform}
            onStop={handleVoiceSend}
            onCancel={recorderActions.cancel}
          />
        ) : (
          <>
            <div
              className="flex-1 rounded-lg px-3.5"
              style={{ background: "var(--bg-primary)", border: "1px solid var(--border-primary)" }}
            >
              <textarea
                ref={textareaRef}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  if (menuOpen && !e.target.value.startsWith("/")) setMenuOpen(false);
                  if (e.target.value) sendTyping();
                }}
                onKeyDown={handleKeyDown}
                onInput={handleInput}
                onPaste={handlePaste}
                disabled={botPending}
                placeholder={isBotChat ? "Сообщение" : "Написать сообщение..."}
                rows={1}
                autoComplete="off"
                spellCheck={false}
                data-lpignore="true"
                data-form-type="other"
                className={clsx(
                  "w-full bg-transparent border-none resize-none text-[13px]",
                  "placeholder:text-text-disabled focus:outline-none",
                  "min-h-[40px] max-h-[160px] py-2.5",
                  isBotChat && text.startsWith("/") ? "text-[var(--accent-color)]" : "text-text-primary",
                )}
              />
            </div>

            {canSend ? (
              <button
                onClick={handleSend}
                className="p-2.5 rounded-xl bg-[var(--accent-color)] hover:brightness-110 transition-all shrink-0 self-center"
              >
                <Icon icon={Send} size={16} className="text-white" />
              </button>
            ) : !isBotChat ? (
              <button
                onClick={() => recorderActions.start()}
                className="p-2.5 rounded-xl hover:bg-[var(--bg-tertiary)] transition-all shrink-0 self-center"
              >
                <Icon icon={Mic} size={16} className="text-text-secondary" />
              </button>
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
