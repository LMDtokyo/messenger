"use client";

import { useState, useEffect, useCallback, use } from "react";
import { useRouter } from "next/navigation";
import { ChatHeader } from "./chat-header";
import { ChatMessages } from "./chat-messages";
import { ChatInput } from "./chat-input";
import { DetailPanel } from "./detail-panel";
import { FileBrowser } from "@features/media/file-browser";

import { useBackSwipe } from "@shared/hooks/use-back-swipe";
import { useAuthStore } from "@shared/stores/auth-store";
import { useContactsStore } from "@shared/stores/contacts-store";
import { useChatStore } from "@shared/stores/chat-store";
import { useCallStore } from "@shared/stores/call-store";
import { SAVED_CHAT_PREFIX, getSavedChatId } from "@shared/stores/chat-helpers";
import { NOVAFATHER_BOT_ID, isBotId } from "@shared/config/novafather";

interface ChatPageProps {
  params: Promise<{ id: string }>;
}

function resolveFromState(shortId: string): string {
  if (shortId.startsWith(SAVED_CHAT_PREFIX)) {
    return getSavedChatId() ?? shortId;
  }
  if (NOVAFATHER_BOT_ID.startsWith(shortId)) return NOVAFATHER_BOT_ID;

  for (const p of useChatStore.getState().chatPreviews) {
    if (p.chatId === shortId || p.chatId.startsWith(shortId)) {
      return p.fingerprint.length > p.chatId.length ? p.fingerprint : p.chatId;
    }
  }
  for (const cid of useChatStore.getState().messages.keys()) {
    if (cid === shortId || cid.startsWith(shortId)) return cid;
  }
  for (const fp of useContactsStore.getState().contacts.keys()) {
    if (fp === shortId || fp.startsWith(shortId)) return fp;
  }
  return shortId;
}

function useResolvedChatId(shortId: string): string {
  const [chatId, setChatId] = useState(() => resolveFromState(shortId));

  useEffect(() => {
    const resolved = resolveFromState(shortId);
    if (resolved.length > chatId.length) setChatId(resolved);

    const unsub = useChatStore.subscribe((state, prev) => {
      if (state.chatPreviews === prev.chatPreviews && state.messages === prev.messages) return;
      const next = resolveFromState(shortId);
      setChatId((cur) => next.length > cur.length ? next : cur);
    });
    return unsub;
  }, [shortId]); // eslint-disable-line react-hooks/exhaustive-deps

  return chatId;
}

export default function ChatPage({ params }: ChatPageProps) {
  const { id: shortId } = use(params);
  const chatId = useResolvedChatId(shortId);
  const router = useRouter();
  useBackSwipe("/chat");
  const [detailOpen, setDetailOpen] = useState(false);
  const [filesOpen, setFilesOpen] = useState(false);

  const fingerprint = useAuthStore((s) => s.fingerprint) ?? "";
  const contact = useContactsStore((s) => s.contacts.get(chatId.toLowerCase()));
  const isBot = useChatStore((s) =>
    s.chatPreviews.find((p) => p.chatId === chatId || p.chatId.startsWith(chatId) || chatId.startsWith(p.chatId))?.isBot
  ) ?? isBotId(chatId);

  const contactName = contact?.displayName || chatId.slice(0, 8);

  const callStatus = useCallStore((s) => s.status);
  const startCall = useCallStore((s) => s.startCall);

  const isCallActive = callStatus !== "idle";

  const handleEsc = useCallback(
    (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (isCallActive) return;
      if (filesOpen) {
        setFilesOpen(false);
      } else if (detailOpen) {
        setDetailOpen(false);
      } else {
        router.push("/chat");
      }
    },
    [detailOpen, filesOpen, isCallActive, router]
  );

  useEffect(() => {
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [handleEsc]);

  const handleAction = useCallback((key: string) => {
    switch (key) {
      case "voice":
        startCall(chatId, fingerprint, contactName, false);
        break;
      case "video":
        startCall(chatId, fingerprint, contactName, true);
        break;
      default:
        break;
    }
  }, [chatId, fingerprint, contactName, startCall]);

  return (
    <>
      <div className="flex-1 flex flex-col overflow-hidden">
        <ChatHeader
          chatId={chatId}
          onToggleDetail={() => setDetailOpen((v) => !v)}
          detailOpen={detailOpen}
          onAction={handleAction}
        />
        <ChatMessages chatId={chatId} />
        <ChatInput chatId={chatId} />
      </div>

      {detailOpen && (
        <DetailPanel chatId={chatId} isBot={isBot} onClose={() => setDetailOpen(false)} />
      )}

      <FileBrowser
        open={filesOpen}
        onClose={() => setFilesOpen(false)}
      />
    </>
  );
}
