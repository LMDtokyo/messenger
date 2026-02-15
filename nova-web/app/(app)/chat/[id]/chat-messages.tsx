"use client";

import { useRef, useEffect, useLayoutEffect, useState, useCallback } from "react";
import { clsx } from "clsx";
import { Lock, Bookmark, X, Reply, Image as ImageIcon } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useThemeStore } from "@shared/stores/theme-store";
import { useChatStore, isSavedChat } from "@shared/stores/chat-store";
import { isBotId } from "@shared/config/novafather";
import { useAuthStore } from "@shared/stores/auth-store";
import { useContactsStore } from "@shared/stores/contacts-store";
import { MessageContextMenu } from "@features/chat/message-context-menu";
import { AttachmentBubble } from "@features/chat/attachment-bubble";
import { CallEventBubble } from "@features/chat/call-event-bubble";
import { InlineButtons } from "@features/chat/inline-buttons";
import { BotTextContent } from "@features/chat/bot-text-content";
import { SpoilerBlock } from "@features/chat/spoiler-block";
import { copyToClipboard } from "@shared/lib/clipboard";
import type { DecryptedMessage, ReplyTo } from "@entities/message/types";
import { TtlBadge, resolveBubble, resolveBgStyle, StatusIcon } from "./chat-messages-utils";

const EMPTY_MESSAGES: DecryptedMessage[] = [];

function isSameDay(a: number, b: number): boolean {
  const da = new Date(a);
  const db = new Date(b);
  return da.getFullYear() === db.getFullYear()
    && da.getMonth() === db.getMonth()
    && da.getDate() === db.getDate();
}

function formatDateLabel(ts: number): string {
  const d = new Date(ts);
  const now = new Date();
  if (isSameDay(ts, now.getTime())) return "Сегодня";
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (isSameDay(ts, yesterday.getTime())) return "Вчера";
  return d.toLocaleDateString("ru-RU", { day: "numeric", month: "long" });
}

function DateSeparator({ timestamp }: { timestamp: number }) {
  return (
    <div className="flex justify-center py-2">
      <div
        className="px-3 py-1 rounded-full"
        style={{ background: "rgba(255,255,255,0.03)" }}
      >
        <span className="text-[11px] text-text-secondary">{formatDateLabel(timestamp)}</span>
      </div>
    </div>
  );
}

interface ChatMessagesProps {
  chatId: string;
}

function senderName(fp: string): string {
  const contact = useContactsStore.getState().contacts.get(fp.toLowerCase());
  return contact?.displayName || fp.slice(0, 8);
}

export function ChatMessages({ chatId }: ChatMessagesProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const { chatBackground } = useThemeStore();
  const messages = useChatStore((s) => s.messages.get(chatId) ?? EMPTY_MESSAGES);
  const setActiveChat = useChatStore((s) => s.setActiveChat);
  const loadOlderMessages = useChatStore((s) => s.loadOlderMessages);
  const forwardToSaved = useChatStore((s) => s.forwardToSaved);
  const setReplyingTo = useChatStore((s) => s.setReplyingTo);
  const fingerprint = useAuthStore((s) => s.fingerprint);
  const isSaved = isSavedChat(chatId);
  const isTyping = useChatStore((s) => s.typingUsers.has(chatId));

  const [menuPos, setMenuPos] = useState<{ x: number; y: number } | null>(null);
  const [menuMsg, setMenuMsg] = useState<DecryptedMessage | null>(null);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [hasOlder, setHasOlder] = useState(true);
  const prependingRef = useRef(false);

  useEffect(() => {
    setActiveChat(chatId);
    prevCountRef.current = 0;
    setHasOlder(true);
    return () => setActiveChat(null);
  }, [chatId, setActiveChat]);

  const bottomRef = useRef<HTMLDivElement>(null);
  const prevCountRef = useRef(0);

  const scrollToBottom = useCallback((smooth = false) => {
    const el = scrollRef.current;
    if (!el) return;
    if (smooth) {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    } else {
      el.scrollTop = el.scrollHeight;
    }
  }, []);

  useLayoutEffect(() => {
    if (messages.length === 0) return;
    const prev = prevCountRef.current;
    prevCountRef.current = messages.length;

    if (prependingRef.current) {
      prependingRef.current = false;
      return;
    }

    if (prev === 0) {
      scrollToBottom();
      requestAnimationFrame(() => scrollToBottom());
    } else {
      requestAnimationFrame(() => scrollToBottom(true));
    }
  }, [messages.length, scrollToBottom]);

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el || loadingOlder || !hasOlder) return;
    if (el.scrollTop < 200) {
      setLoadingOlder(true);
      const prevHeight = el.scrollHeight;
      prependingRef.current = true;
      loadOlderMessages(chatId).then((loaded) => {
        if (!loaded) {
          setHasOlder(false);
        } else {
          requestAnimationFrame(() => {
            if (scrollRef.current) {
              scrollRef.current.scrollTop = scrollRef.current.scrollHeight - prevHeight;
            }
          });
        }
        setLoadingOlder(false);
      });
    }
  }, [chatId, loadOlderMessages, loadingOlder, hasOlder]);

  const handleContextMenu = useCallback((e: React.MouseEvent, msg: DecryptedMessage) => {
    e.preventDefault();
    setMenuPos({ x: e.clientX, y: e.clientY });
    setMenuMsg(msg);
  }, []);

  const handleLongPress = useCallback((touch: React.TouchEvent, msg: DecryptedMessage) => {
    const t = touch.touches[0];
    setMenuPos({ x: t.clientX, y: t.clientY });
    setMenuMsg(msg);
  }, []);

  const closeMenu = useCallback(() => {
    setMenuPos(null);
    setMenuMsg(null);
  }, []);

  const handleReply = useCallback(() => {
    if (!menuMsg) return;
    const reply: ReplyTo = {
      id: menuMsg.id,
      content: menuMsg.content,
      senderFingerprint: menuMsg.senderFingerprint,
      attachments: menuMsg.attachments?.map((a) => ({ name: a.name, mimeType: a.mimeType })),
    };
    setReplyingTo(reply);
  }, [menuMsg, setReplyingTo]);

  const handleBotCallback = useCallback((data: string) => {
    useChatStore.getState().sendMessage(chatId, data, chatId);
  }, [chatId]);

  const scrollToMessage = useCallback((msgId: string) => {
    const el = scrollRef.current?.querySelector(`[data-msg-id="${msgId}"]`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.add("bg-[var(--accent-color-10)]");
      setTimeout(() => el.classList.remove("bg-[var(--accent-color-10)]"), 1500);
    }
  }, []);

  const bgStyle = resolveBgStyle(chatBackground);

  return (
    <>
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto px-3 sm:px-4 py-4 space-y-1"
        style={bgStyle}
        onScroll={handleScroll}
      >
        {loadingOlder && (
          <div className="flex justify-center py-3">
            <div className="w-5 h-5 border-2 border-[var(--accent-color)] border-t-transparent rounded-full animate-spin" />
          </div>
        )}
        {!isSaved && (
          <div className="flex items-center justify-center gap-1.5 py-2">
            <Lock className="w-[10px] h-[10px] text-text-disabled" />
            <span className="text-[10px] text-text-disabled">Сквозное шифрование</span>
          </div>
        )}
        {isSaved && messages.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full py-12">
            <Bookmark className="w-10 h-10 text-text-disabled mb-3" />
            <span className="text-sm text-text-disabled">Избранное</span>
            <span className="text-xs text-text-disabled mt-1">
              Сохраняйте сюда важные сообщения
            </span>
          </div>
        )}
        {messages.map((msg, i) => {
          if (!msg.content && !msg.attachments?.length && !msg.callEvent && !msg.inlineButtons?.length) return null;
          const prev = messages[i - 1];
          const isGrouped = prev?.senderFingerprint === msg.senderFingerprint;
          const showDateSep = !prev || !isSameDay(prev.timestamp, msg.timestamp);

          if (msg.callEvent) {
            return (
              <div key={msg.id}>
                {showDateSep && <DateSeparator timestamp={msg.timestamp} />}
                <CallEventBubble
                  event={msg.callEvent}
                  isOwn={msg.senderFingerprint === fingerprint}
                  timestamp={msg.timestamp}
                />
              </div>
            );
          }

          return (
            <div key={msg.id}>
              {showDateSep && <DateSeparator timestamp={msg.timestamp} />}
              <MessageBubble
                message={msg}
                isOwn={msg.senderFingerprint === fingerprint}
                isBotMessage={isBotId(chatId) && msg.senderFingerprint !== fingerprint}
                grouped={isGrouped && !showDateSep}
                onContextMenu={(e) => handleContextMenu(e, msg)}
                onLongPress={(e) => handleLongPress(e, msg)}
                onBotCallback={handleBotCallback}
                onImageOpen={setLightboxSrc}
                onReplyClick={scrollToMessage}
              />
            </div>
          );
        })}
        {isTyping && <TypingIndicator />}
        <div ref={bottomRef} className="h-px" />
      </div>
      <MessageContextMenu
        position={menuPos}
        onClose={closeMenu}
        onForwardToSaved={() => { if (menuMsg) forwardToSaved(menuMsg); }}
        onCopy={() => { if (menuMsg) copyToClipboard(menuMsg.content); }}
        onReply={handleReply}
        onDelete={() => {}}
        isOwn={menuMsg?.senderFingerprint === fingerprint}
      />
      <ImageLightbox src={lightboxSrc} onClose={() => setLightboxSrc(null)} />
    </>
  );
}

function ReplyQuote({ replyTo, onReplyClick }: { replyTo: ReplyTo; onReplyClick?: (id: string) => void }) {
  const myFp = useAuthStore.getState().fingerprint;
  const isMe = replyTo.senderFingerprint === myFp;
  const name = isMe ? "Вы" : senderName(replyTo.senderFingerprint);
  const hasImage = replyTo.attachments?.some((a) => a.mimeType.startsWith("image/"));
  const text = replyTo.content || (hasImage ? "Фото" : "Вложение");

  return (
    <button
      type="button"
      onClick={() => onReplyClick?.(replyTo.id)}
      className="flex items-start gap-1.5 mb-1.5 w-full text-left rounded-lg px-2.5 py-1.5 border-l-2 border-[var(--accent-color)] cursor-pointer hover:opacity-80 transition-opacity"
      style={{ background: "var(--accent-color-10)" }}
    >
      <Reply className="w-3 h-3 text-[var(--accent-color)] mt-0.5 shrink-0 scale-x-[-1]" />
      <div className="min-w-0 flex-1">
        <div className="text-[10px] font-medium text-[var(--accent-color)] truncate">{name}</div>
        <div className="text-[11px] text-text-disabled truncate flex items-center gap-1">
          {hasImage && <ImageIcon className="w-3 h-3 shrink-0" />}
          {text}
        </div>
      </div>
    </button>
  );
}

function MessageBubble({
  message,
  isOwn,
  isBotMessage,
  grouped,
  onContextMenu,
  onLongPress,
  onBotCallback,
  onImageOpen,
  onReplyClick,
}: {
  message: DecryptedMessage;
  isOwn: boolean;
  isBotMessage: boolean;
  grouped: boolean;
  onContextMenu: (e: React.MouseEvent) => void;
  onLongPress: (e: React.TouchEvent) => void;
  onBotCallback: (data: string, messageId?: string) => void;
  onImageOpen: (src: string) => void;
  onReplyClick: (id: string) => void;
}) {
  const { bubbleStyle, borderRadius } = useThemeStore();
  const longPressTimer = useRef<ReturnType<typeof setTimeout>>(null);

  const time = new Date(message.timestamp).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  const r = Math.max(borderRadius, 6);
  const tail = grouped ? r : 4;

  const radiusStr = isOwn
    ? `${r}px ${r}px ${tail}px ${r}px`
    : `${r}px ${r}px ${r}px ${tail}px`;

  const bubbleCss = resolveBubble(bubbleStyle, isOwn);
  const hasAttachments = !!message.attachments?.length;

  return (
    <div
      data-msg-id={message.id}
      className={clsx(
        "flex transition-colors duration-700",
        isOwn ? "justify-end" : "justify-start",
        !grouped && "mt-2"
      )}
    >
      <div
        className="max-w-[75%] px-3.5 py-2 text-[13px] relative select-text"
        style={{
          borderRadius: radiusStr,
          ...bubbleCss,
        }}
        onContextMenu={onContextMenu}
        onTouchStart={(e) => {
          longPressTimer.current = setTimeout(() => onLongPress(e), 500);
        }}
        onTouchEnd={() => {
          if (longPressTimer.current) clearTimeout(longPressTimer.current);
        }}
        onTouchMove={() => {
          if (longPressTimer.current) clearTimeout(longPressTimer.current);
        }}
      >
        {message.replyTo && (
          <ReplyQuote replyTo={message.replyTo} onReplyClick={onReplyClick} />
        )}

        {hasAttachments && (
          <AttachmentBubble attachments={message.attachments!} isOwn={isOwn} chatId={message.chatId} onImageOpen={onImageOpen} />
        )}

        {message.content ? (
          message.spoilerMarks?.length ? (
            <SpoilerBlock content={message.content} marks={message.spoilerMarks} />
          ) : isBotMessage ? (
            <BotTextContent content={message.content} messageTimestamp={message.timestamp} />
          ) : (
            <p style={{ color: "var(--text-primary)", lineHeight: 1.45, whiteSpace: "pre-wrap", wordBreak: "break-word", margin: 0 }}>
              {message.content}
            </p>
          )
        ) : null}

        {message.inlineButtons?.length ? (
          <InlineButtons
            buttons={message.inlineButtons}
            onCallback={(data) => onBotCallback(data, message.id)}
          />
        ) : null}

        <div className="flex items-center justify-end gap-1 mt-[3px] -mb-[2px]">
          {message.ttlSeconds && (
            <TtlBadge expiresAt={message.expiresAt} ttl={message.ttlSeconds} />
          )}
          {message.isSaved && (
            <Bookmark className="w-[10px] h-[10px] text-[var(--accent-color)]" />
          )}
          {message.sealedSender && (
            <Lock className="w-[10px] h-[10px] text-nova-mint" />
          )}
          {isOwn && <StatusIcon status={message.status} />}
          <span
            className="text-[10px] leading-none"
            style={{ color: "var(--text-disabled)" }}
            suppressHydrationWarning
          >
            {time}
          </span>
        </div>
      </div>
    </div>
  );
}

function ImageLightbox({ src, onClose }: { src: string | null; onClose: () => void }) {
  useEffect(() => {
    if (!src) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [src, onClose]);

  return (
    <AnimatePresence>
      {src && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-sm"
          onClick={onClose}
        >
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 rounded-xl bg-white/10 hover:bg-white/20 transition-colors z-10"
          >
            <X className="w-6 h-6 text-white" />
          </button>
          <motion.img
            initial={{ scale: 0.9 }}
            animate={{ scale: 1 }}
            exit={{ scale: 0.9 }}
            src={src}
            alt=""
            className="max-w-[90vw] max-h-[90vh] object-contain rounded-xl"
            onClick={(e) => e.stopPropagation()}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function TypingIndicator() {
  return (
    <div className="flex justify-start mt-2">
      <div
        className="px-3.5 py-2.5 rounded-xl flex items-center gap-1.5"
        style={{ background: "var(--bg-secondary)" }}
      >
        <span className="typing-dot" />
        <span className="typing-dot" style={{ animationDelay: "0.15s" }} />
        <span className="typing-dot" style={{ animationDelay: "0.3s" }} />
        <style jsx>{`
          .typing-dot {
            width: 6px;
            height: 6px;
            border-radius: 50%;
            background: var(--text-disabled);
            animation: typing-bounce 1.2s infinite ease-in-out;
          }
          @keyframes typing-bounce {
            0%, 60%, 100% { transform: translateY(0); opacity: 0.4; }
            30% { transform: translateY(-4px); opacity: 1; }
          }
        `}</style>
      </div>
    </div>
  );
}
