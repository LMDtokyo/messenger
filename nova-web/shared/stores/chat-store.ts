"use client";

import { create } from "zustand";
import type {
  DecryptedMessage, ChatPreview, MessageStatus,
  SpoilerMark, Attachment, ReplyTo, CallEvent,
} from "@entities/message/types";
import { novaWs } from "@shared/lib/ws";
import { uuid } from "@shared/lib/uuid";
import { cryptoBridge } from "@shared/workers/crypto-bridge";
import { getMessagesByChatId, getOlderMessages, getLastMessagePerChat, upsertMessage, upsertMessages, deleteExpiredMessages, deleteMessagesByChatId, resolveFullChatId, nextSeq } from "@shared/lib/db";
import { api } from "@shared/lib/api";
import { useAuthStore } from "./auth-store";
import { useContactsStore } from "./contacts-store";
import { invalidateAvatarProbe } from "@shared/ui/user-avatar";
import { isBotId } from "@shared/config/novafather";
import { dispatchIncomingCall, dispatchMissedCall } from "@shared/lib/call-dispatch";
import { useSettingsStore } from "./settings-store";
import { notificationSound } from "@shared/lib/notification-sound";
import {
  SAVED_CHAT_PREFIX, getSavedChatId, isSavedChat, resolveFullId,
  toStoredEncrypted, toDecrypted, toDecryptedSecure,
  filesToAttachments, persistAttachments, uploadAttachments, buildPreviews,
} from "./chat-helpers";

export { SAVED_CHAT_PREFIX, getSavedChatId, isSavedChat };

interface SendOptions {
  spoilerMarks?: SpoilerMark[];
  attachments?: File[];
  ttlSeconds?: number;
  voiceMeta?: { durationMs: number; waveform: number[] };
}

interface ChatState {
  messages: Map<string, DecryptedMessage[]>;
  activeChatId: string | null;
  chatPreviews: ChatPreview[];
  lastSyncTimestamp: number;
  botConversations: Set<string>;
  pendingBotStart: string | null;
  typingUsers: Map<string, number>;
  replyingTo: ReplyTo | null;
  setReplyingTo: (reply: ReplyTo | null) => void;
  setActiveChat: (chatId: string | null) => void;
  loadChatHistory: (chatId: string) => Promise<void>;
  loadOlderMessages: (chatId: string) => Promise<boolean>;
  syncHistory: () => Promise<void>;
  sendMessage: (chatId: string, content: string, recipientFp: string, opts?: SendOptions) => Promise<void>;
  forwardToSaved: (message: DecryptedMessage) => Promise<void>;
  receiveMessage: (envelope: Uint8Array) => Promise<void>;
  updateMessageStatus: (chatId: string, messageId: string, status: MessageStatus) => void;
  setTyping: (chatId: string) => void;
  cleanExpired: () => Promise<number>;
  startBotConversation: (botId: string) => Promise<void>;
  createGroup: (chatId: string, groupName: string, members: string[]) => Promise<void>;
  insertCallEvent: (chatId: string, senderFp: string, event: CallEvent) => void;
  stopBot: (botId: string) => Promise<void>;
  fullSync: () => Promise<void>;
  loadAllPreviews: () => Promise<void>;
  initWsListener: () => () => void;
}

let rebuildScheduled = false;

function schedulePreviewRebuild() {
  if (rebuildScheduled) return;
  rebuildScheduled = true;
  queueMicrotask(() => {
    rebuildScheduled = false;
    const state = useChatStore.getState();
    const next = buildPreviews(state.messages, state.botConversations);
    const prev = state.chatPreviews;
    if (prev.length === next.length && prev.every((p, i) =>
      p.chatId === next[i].chatId
      && p.lastMessageTime === next[i].lastMessageTime
      && p.unreadCount === next[i].unreadCount
      && p.lastMessage === next[i].lastMessage
      && p.displayName === next[i].displayName
      && p.avatarUrl === next[i].avatarUrl
    )) return;
    useChatStore.setState({ chatPreviews: next });
  });
}

export const useChatStore = create<ChatState>()((set, get) => ({
  messages: new Map(),
  activeChatId: null,
  chatPreviews: [],
  lastSyncTimestamp: Date.now(),
  botConversations: new Set(),
  pendingBotStart: null,
  typingUsers: new Map(),
  replyingTo: null,
  setReplyingTo: (reply) => set({ replyingTo: reply }),

  setActiveChat: (chatId) => {
    set({ activeChatId: chatId });
    if (chatId) {
      get().loadChatHistory(chatId).then(() => {
        if (isSavedChat(chatId)) return;
        const fp = useAuthStore.getState().fingerprint;
        if (!fp) return;
        const msgs = get().messages.get(chatId) ?? [];
        const isVisible = typeof document !== "undefined" && document.visibilityState === "visible";
        if (!isBotId(chatId) && useAuthStore.getState().isAuthenticated) {
          const fromOthers = msgs.filter((m) => m.senderFingerprint !== fp);
          if (fromOthers.length > 0) {
            const latest = fromOthers[fromOthers.length - 1];
            api.chat.ack(chatId, latest.id, latest.senderFingerprint, isVisible ? 2 : 1).catch(() => {});
          }
        }
        if (isVisible) {
          const hasUnread = msgs.some((m) => m.senderFingerprint !== fp && m.status !== "read");
          if (hasUnread) {
            set((state) => {
              const next = new Map(state.messages);
              const chat = next.get(chatId);
              if (!chat) return state;
              next.set(chatId, chat.map((m) =>
                m.senderFingerprint !== fp && m.status !== "read" ? { ...m, status: "read" as const } : m
              ));
              return { messages: next };
            });
            schedulePreviewRebuild();
            const updated = get().messages.get(chatId) ?? [];
            for (const m of updated) {
              if (m.senderFingerprint !== fp) toStoredEncrypted(m).then((s) => upsertMessage(s));
            }
          }
        }
      });
    }
  },

  loadChatHistory: async (chatId) => {
    let cached = await getMessagesByChatId(chatId);
    if (cached.length === 0 && chatId.length >= 32) {
      const short = chatId.slice(0, 8);
      const fallback = await getMessagesByChatId(short);
      if (fallback.length > 0) {
        cached = fallback;
      }
    }
    const msgs = await Promise.all(cached.map(toDecryptedSecure));
    const resolvedMsgs = msgs.map((m) =>
      m.chatId !== chatId && chatId.startsWith(m.chatId) ? { ...m, chatId } : m
    );
    set((state) => {
      const next = new Map(state.messages);
      const existing = next.get(chatId) ?? [];
      if (resolvedMsgs.length > 0 || existing.length === 0) {
        next.set(chatId, resolvedMsgs);
      }
      if (chatId.length >= 32) {
        const short = chatId.slice(0, 8);
        if (next.has(short) && short !== chatId) {
          const shortMsgs = next.get(short) ?? [];
          if (shortMsgs.length > 0) {
            const ids = new Set(next.get(chatId)?.map((m) => m.id) ?? []);
            const fresh = shortMsgs.filter((m) => !ids.has(m.id)).map((m) => ({ ...m, chatId }));
            if (fresh.length > 0) {
              next.set(chatId, [...(next.get(chatId) ?? []), ...fresh]);
            }
          }
          next.delete(short);
        }
      }
      const bots = new Set(state.botConversations);
      if (isBotId(chatId) && (next.get(chatId)?.length ?? 0) > 0) bots.add(chatId);
      return { messages: next, botConversations: bots };
    });
    schedulePreviewRebuild();
  },

  loadOlderMessages: async (chatId) => {
    const existing = get().messages.get(chatId);
    if (!existing || existing.length === 0) return false;
    const oldest = existing[0];
    const older = await getOlderMessages(chatId, oldest.seq);
    if (older.length === 0) return false;
    const olderMsgs = await Promise.all(older.map(toDecryptedSecure));
    set((state) => {
      const next = new Map(state.messages);
      const current = next.get(chatId) ?? [];
      const existingIds = new Set(current.map((m) => m.id));
      const fresh = olderMsgs.filter((m) => !existingIds.has(m.id));
      if (fresh.length === 0) return state;
      next.set(chatId, [...fresh, ...current]);
      return { messages: next };
    });
    return true;
  },

  syncHistory: async () => {
    const chatIds = Array.from(get().messages.keys());
    for (const chatId of chatIds) {
      const cached = await getMessagesByChatId(chatId);
      const decrypted = await Promise.all(cached.map(toDecryptedSecure));
      set((state) => {
        const existing = state.messages.get(chatId) ?? [];
        const existingIds = new Set(existing.map((m) => m.id));
        const newMsgs = decrypted.filter((m) => !existingIds.has(m.id));
        if (newMsgs.length === 0) return state;
        const merged = [...existing, ...newMsgs].sort((a, b) => a.seq - b.seq);
        const next = new Map(state.messages);
        next.set(chatId, merged);
        return { messages: next };
      });
    }
    set({ lastSyncTimestamp: Date.now() });
    schedulePreviewRebuild();
  },

  startBotConversation: async (botId) => {
    set({ pendingBotStart: botId });
    try {
      await api.bot.startConversation(botId);
    } catch {
      // ignore — conversation may already exist server-side
    }
    set((state) => {
      const next = new Set(state.botConversations);
      next.add(botId);
      return { botConversations: next, pendingBotStart: null };
    });
  },

  createGroup: async (chatId, groupName, members) => {
    const fingerprint = useAuthStore.getState().fingerprint;
    if (!fingerprint) return;
    const systemMsg: DecryptedMessage = {
      id: uuid(), seq: nextSeq(), chatId,
      senderFingerprint: fingerprint,
      content: `Группа «${groupName}» создана`,
      timestamp: Date.now(), status: "delivered", sealedSender: true,
    };
    set((state) => {
      const next = new Map(state.messages);
      next.set(chatId, [systemMsg]);
      return { messages: next };
    });
    schedulePreviewRebuild();
    await toStoredEncrypted(systemMsg).then(upsertMessage);
  },

  sendMessage: async (chatId, content, recipientFingerprint, opts?) => {
    const fingerprint = useAuthStore.getState().fingerprint;
    if (!fingerprint) throw new Error("not authenticated");
    console.log("[sendMessage] input:", { chatId, recipientFingerprint, chatIdLen: chatId.length, fpLen: recipientFingerprint.length });

    let resolvedFp = resolveFullId(recipientFingerprint, get().chatPreviews);
    if (resolvedFp.length < 32) {
      for (const fp of useContactsStore.getState().contacts.keys()) {
        if (fp.startsWith(resolvedFp)) { resolvedFp = fp; break; }
      }
    }
    if (resolvedFp.length < 32) {
      resolvedFp = await resolveFullChatId(resolvedFp);
    }
    recipientFingerprint = resolvedFp;

    if (chatId.length < 64 && !isSavedChat(chatId) && !isBotId(chatId) && !chatId.startsWith("grp_")) {
      const resolved = resolveFullId(chatId, get().chatPreviews);
      if (resolved.length >= 32) chatId = resolved;
      else if (recipientFingerprint.length >= 32) chatId = recipientFingerprint;
      else {
        for (const fp of useContactsStore.getState().contacts.keys()) {
          if (fp.startsWith(chatId)) { chatId = fp; break; }
        }
      }
    }

    console.log("[sendMessage] resolved:", { chatId, recipientFingerprint, chatIdLen: chatId.length, fpLen: recipientFingerprint.length });

    const preview = get().chatPreviews.find(
      (p) => p.chatId === chatId || p.chatId.startsWith(chatId),
    );
    const isBotMsg = preview?.isBot || get().botConversations.has(chatId) || isBotId(chatId);
    if (isBotMsg && !get().botConversations.has(chatId)) {
      await get().startBotConversation(chatId);
    }

    const messageId = uuid();
    const timestamp = Date.now();
    const saved = isSavedChat(chatId);
    const marks = opts?.spoilerMarks?.length ? opts.spoilerMarks : undefined;
    const files = opts?.attachments;
    let atts = files?.length ? filesToAttachments(files) : undefined;
    if (atts?.length && opts?.voiceMeta) {
      atts = [{ ...atts[0], isVoice: true, durationMs: opts.voiceMeta.durationMs, waveform: opts.voiceMeta.waveform }];
    }
    const ttl = opts?.ttlSeconds && opts.ttlSeconds > 0 ? opts.ttlSeconds : undefined;
    const expiresAt = ttl ? timestamp + ttl * 1000 : undefined;

    const replyTo = get().replyingTo ?? undefined;
    const optimistic: DecryptedMessage = {
      id: messageId, seq: nextSeq(), chatId, senderFingerprint: fingerprint,
      content, timestamp, status: saved ? "delivered" : "sending",
      sealedSender: true, isSaved: saved, spoilerMarks: marks,
      attachments: atts, ttlSeconds: ttl, expiresAt, replyTo,
    };
    set({ replyingTo: null });

    if (files?.length && atts?.length) {
      await persistAttachments(messageId, chatId, files, atts);
    }

    set((state) => {
      const next = new Map(state.messages);
      next.set(chatId, [...(next.get(chatId) ?? []), optimistic]);
      return { messages: next };
    });
    schedulePreviewRebuild();

    await toStoredEncrypted(optimistic).then(upsertMessage);

    if (saved) {
      await toStoredEncrypted({ ...optimistic, status: "delivered" }).then(upsertMessage);
      return;
    }

    if (isBotMsg) {
      try {
        const resp = await api.bot.sendUserMessage(chatId, content);
        const botStatus = resp.botReply ? "read" : "delivered";
        get().updateMessageStatus(chatId, messageId, botStatus);
        await toStoredEncrypted({ ...optimistic, status: botStatus }).then(upsertMessage);

        if (resp.botReply) {
          const buttons = resp.botReply.inlineButtons?.map((b) => ({
            text: b.text, callbackData: b.callbackData,
          }));
          const botMsg: DecryptedMessage = {
            id: uuid(), seq: nextSeq(), chatId, senderFingerprint: chatId,
            content: resp.botReply.content, timestamp: resp.timestamp * 1000,
            status: "delivered", sealedSender: true,
            inlineButtons: buttons?.length ? buttons : undefined,
          };
          set((state) => {
            const next = new Map(state.messages);
            next.set(chatId, [...(next.get(chatId) ?? []), botMsg]);
            return { messages: next };
          });
          schedulePreviewRebuild();
          await toStoredEncrypted(botMsg).then(upsertMessage);
        }
      } catch {
        get().updateMessageStatus(chatId, messageId, "failed");
        await toStoredEncrypted({ ...optimistic, status: "failed" }).then(upsertMessage);
      }
      return;
    }

    try {
      let sendAtts = atts;
      if (files?.length && atts?.length) {
        sendAtts = await uploadAttachments(files, atts);
      }
      const encoder = new TextEncoder();
      const plaintext = encoder.encode(JSON.stringify({
        id: messageId, chatId, content, timestamp,
        senderFingerprint: fingerprint,
        spoilerMarks: marks, attachments: sendAtts, ttlSeconds: ttl,
        replyTo,
      }));

      const recipientPubKey = useContactsStore.getState().getPublicKey(recipientFingerprint);
      let envelopeB64: string;

      if (recipientPubKey) {
        const { ciphertext, nonce } = await cryptoBridge.encrypt(plaintext, recipientPubKey);
        const envelope = new Uint8Array(nonce.length + ciphertext.length);
        envelope.set(nonce, 0);
        envelope.set(ciphertext, nonce.length);
        envelopeB64 = btoa(String.fromCharCode(...envelope));
      } else {
        envelopeB64 = btoa(String.fromCharCode(...plaintext));
      }

      const contentType = opts?.voiceMeta ? 2 : 1;
      const hasPubKey = !!recipientPubKey;
      console.log("[sendMessage] api.chat.send:", { chatId, recipientFingerprint, contentType, envLen: envelopeB64.length, encrypted: hasPubKey });
      await api.chat.send(
        chatId, recipientFingerprint, envelopeB64, contentType, ttl ?? 0,
      );
      console.log("[sendMessage] sent OK, messageId:", messageId);

      get().updateMessageStatus(chatId, messageId, "sent");
      await toStoredEncrypted({ ...optimistic, status: "sent" }).then(upsertMessage);
    } catch (err) {
      console.error("[sendMessage] FAILED:", err);
      get().updateMessageStatus(chatId, messageId, "failed");
      await toStoredEncrypted({ ...optimistic, status: "failed" }).then(upsertMessage);
    }
  },

  forwardToSaved: async (message) => {
    const savedId = getSavedChatId();
    if (!savedId) return;
    const fp = useAuthStore.getState().fingerprint!;
    const newMsg: DecryptedMessage = {
      id: uuid(), seq: nextSeq(), chatId: savedId,
      senderFingerprint: fp, content: message.content,
      timestamp: Date.now(), status: "delivered", sealedSender: true,
      isSaved: true, spoilerMarks: message.spoilerMarks, attachments: message.attachments,
    };

    set((state) => {
      const next = new Map(state.messages);
      next.set(savedId, [...(next.get(savedId) ?? []), newMsg]);
      return { messages: next };
    });
    schedulePreviewRebuild();

    await toStoredEncrypted(newMsg).then(upsertMessage);
  },

  receiveMessage: async (envelope) => {
    console.log("[receiveMessage] start, bytes:", envelope.length);
    try {
      const decoder = new TextDecoder();
      const raw = decoder.decode(envelope);
      let parsed: {
        id: string; chatId: string; content: string; timestamp: number;
        senderFingerprint?: string; spoilerMarks?: SpoilerMark[];
        attachments?: Attachment[]; ttlSeconds?: number;
        replyTo?: ReplyTo;
      };

      try {
        const evt = JSON.parse(raw) as { chat_id: string; message_id: string; ts: number; env: number[] | string };
        if (evt.chat_id && evt.env) {
          let envBytes: Uint8Array;
          if (typeof evt.env === "string") {
            const bin = atob(evt.env);
            envBytes = new Uint8Array(bin.length);
            for (let i = 0; i < bin.length; i++) envBytes[i] = bin.charCodeAt(i);
          } else {
            envBytes = new Uint8Array(evt.env);
          }

          let inner: Record<string, unknown>;
          try {
            const senderPubKey = envBytes.slice(0, 32);
            const cipherPayload = envBytes.slice(32);
            const plaintext = await cryptoBridge.decrypt(cipherPayload, senderPubKey);
            inner = JSON.parse(decoder.decode(plaintext));
          } catch {
            inner = JSON.parse(decoder.decode(envBytes));
          }
          parsed = {
            id: (inner.id as string) || evt.message_id,
            chatId: (inner.chatId as string) || evt.chat_id,
            content: (inner.content as string) || "",
            timestamp: (inner.timestamp as number) || evt.ts * 1000,
            senderFingerprint: inner.senderFingerprint as string | undefined,
            spoilerMarks: inner.spoilerMarks as SpoilerMark[] | undefined,
            attachments: inner.attachments as Attachment[] | undefined,
            ttlSeconds: inner.ttlSeconds as number | undefined,
            replyTo: inner.replyTo as ReplyTo | undefined,
          };
        } else {
          parsed = JSON.parse(raw);
        }
      } catch {
        const senderPubKey = envelope.slice(0, 32);
        const cipherPayload = envelope.slice(32);
        const plaintext = await cryptoBridge.decrypt(cipherPayload, senderPubKey);
        const inner = JSON.parse(decoder.decode(plaintext));
        const senderFp = Array.from(senderPubKey, (b: number) => b.toString(16).padStart(2, "0")).join("");
        parsed = { ...inner, senderFingerprint: senderFp };
      }

      const senderFp = (parsed.senderFingerprint || parsed.chatId)?.toLowerCase();
      const myFp = useAuthStore.getState().fingerprint?.toLowerCase();
      const displayChatId = senderFp && senderFp !== myFp ? senderFp : (parsed.chatId?.toLowerCase() ?? senderFp);
      console.log("[receiveMessage] parsed:", { id: parsed.id, chatId: parsed.chatId, senderFp, myFp, displayChatId, content: parsed.content?.slice(0, 50) });
      if (!parsed.id || !displayChatId) { console.warn("[receiveMessage] skip: missing id or chatId"); return; }
      const ttl = parsed.ttlSeconds;
      const expiresAt = ttl ? parsed.timestamp + ttl * 1000 : undefined;

      const activeId = get().activeChatId;
      const isActive = activeId === displayChatId
        || (activeId != null && displayChatId.startsWith(activeId))
        || (activeId != null && activeId.startsWith(displayChatId));
      const isVisible = typeof document !== "undefined" && document.visibilityState === "visible";
      const isRead = isActive && isVisible;
      const msg: DecryptedMessage = {
        id: parsed.id, seq: nextSeq(), chatId: displayChatId, senderFingerprint: senderFp,
        content: parsed.content, timestamp: parsed.timestamp,
        status: isRead ? "read" : "delivered", sealedSender: true,
        spoilerMarks: parsed.spoilerMarks,
        attachments: parsed.attachments,
        ttlSeconds: ttl, expiresAt,
        replyTo: parsed.replyTo,
      };

      let isDuplicate = false;
      console.log("[receiveMessage] saving msg:", { id: msg.id, chatId: displayChatId, status: msg.status });
      set((state) => {
        const next = new Map(state.messages);

        if (displayChatId.length >= 32) {
          for (const key of next.keys()) {
            if (key !== displayChatId && key.length < displayChatId.length && displayChatId.startsWith(key)) {
              const oldMsgs = next.get(key) ?? [];
              next.delete(key);
              const existing = next.get(displayChatId) ?? [];
              next.set(displayChatId, [...oldMsgs, ...existing]);
              break;
            }
          }
        }

        const chat = next.get(displayChatId) ?? [];
        if (chat.some((m) => m.id === parsed.id)) { isDuplicate = true; console.log("[receiveMessage] DUPLICATE, skipping"); return state; }
        next.set(displayChatId, [...chat, msg]);
        console.log("[receiveMessage] added to store, chatMsgCount:", chat.length + 1);
        const typing = new Map(state.typingUsers);
        typing.delete(displayChatId);
        return { messages: next, typingUsers: typing };
      });
      if (!isDuplicate) schedulePreviewRebuild();

      if (!isDuplicate) await toStoredEncrypted(msg).then(upsertMessage);
      set({ lastSyncTimestamp: parsed.timestamp });

      if (!isDuplicate && !isRead && typeof window !== "undefined") {
        const settings = useSettingsStore.getState();
        if (settings.notificationsEnabled) {
          notificationSound.play();
        }
      }

      if (isBotId(displayChatId)) {
        // bots don't need delivery receipts
      } else if (isRead) {
        api.chat.ack(displayChatId, parsed.id, senderFp, 2).catch(() => {});
      } else {
        api.chat.ack(displayChatId, parsed.id, senderFp, 1).catch(() => {});
      }
    } catch (err) {
      console.error("[receiveMessage] Failed:", err);
    }
  },

  setTyping: (chatId) => {
    set((state) => {
      const next = new Map(state.typingUsers);
      next.set(chatId, Date.now());
      return { typingUsers: next };
    });
    setTimeout(() => {
      set((state) => {
        const ts = state.typingUsers.get(chatId);
        if (ts && Date.now() - ts >= 3000) {
          const next = new Map(state.typingUsers);
          next.delete(chatId);
          return { typingUsers: next };
        }
        return state;
      });
    }, 3500);
  },

  updateMessageStatus: (chatId, messageId, status) => {
    set((state) => {
      const next = new Map(state.messages);
      const chat = next.get(chatId);
      if (!chat) return state;
      const updated = chat.map((m) => (m.id === messageId ? { ...m, status } : m));
      next.set(chatId, updated);
      const msg = updated.find((m) => m.id === messageId);
      if (msg) toStoredEncrypted(msg).then(upsertMessage);
      return { messages: next };
    });
    schedulePreviewRebuild();
  },

  insertCallEvent: (chatId, senderFp, event) => {
    const msg: DecryptedMessage = {
      id: uuid(),
      seq: Date.now(),
      chatId,
      senderFingerprint: senderFp,
      content: "",
      timestamp: Date.now(),
      status: "read",
      sealedSender: false,
      callEvent: event,
    };
    set((state) => {
      const next = new Map(state.messages);
      const list = [...(next.get(chatId) ?? []), msg];
      next.set(chatId, list);
      return { messages: next };
    });
    schedulePreviewRebuild();
    toStoredEncrypted(msg).then(upsertMessage);
  },

  cleanExpired: async () => {
    const count = await deleteExpiredMessages();
    if (count === 0) return 0;
    const { activeChatId } = get();
    if (activeChatId) await get().loadChatHistory(activeChatId);
    return count;
  },

  stopBot: async (botId) => {
    await deleteMessagesByChatId(botId);
    set((state) => {
      const next = new Map(state.messages);
      next.delete(botId);
      const bots = new Set(state.botConversations);
      bots.delete(botId);
      return { messages: next, botConversations: bots };
    });
    schedulePreviewRebuild();
  },

  fullSync: async () => {
    try {
      const { chats } = await api.chat.getChats(500);
      if (!chats?.length) return;

      const localMessages = get().messages;

      for (const chat of chats) {
        if (localMessages.has(chat.chatId)) continue;

        try {
          const { messages: serverMsgs } = await api.chat.getHistory(chat.chatId, undefined, 100);
          if (!serverMsgs?.length) continue;

          const stored = serverMsgs.map((m) => ({
            id: m.messageId,
            seq: nextSeq(),
            chatId: m.chatId,
            senderFingerprint: "",
            content: "",
            timestamp: m.timestamp * 1000,
            status: "delivered" as const,
            sealedSender: true,
            attachments: JSON.stringify([{
              sealedEnvelope: m.sealedSenderEnvelope,
              contentType: m.contentType,
            }]),
          }));

          await upsertMessages(stored);

          const msgs = stored.map(toDecrypted);
          set((state) => {
            const next = new Map(state.messages);
            next.set(chat.chatId, msgs);
            return { messages: next };
          });
        } catch {
          // skip chat if history fetch fails
        }
      }
    } catch {
      // server unreachable — skip sync
    }
    schedulePreviewRebuild();
  },

  loadAllPreviews: async () => {
    const lastMessages = await getLastMessagePerChat();
    if (lastMessages.length === 0) {
      if (useAuthStore.getState().isAuthenticated) {
        await get().fullSync();
      }
      return;
    }
    const existing = get().messages;
    const toDecryptList = lastMessages.filter((s) => !existing.has(s.chatId));
    const decrypted = await Promise.all(toDecryptList.map(toDecryptedSecure));

    const contacts = useContactsStore.getState().contacts;
    const resolveShort = (cid: string): string => {
      if (cid.length >= 32) return cid;
      for (const fp of contacts.keys()) {
        if (fp.startsWith(cid)) return fp;
      }
      return cid;
    };

    set((state) => {
      const next = new Map(state.messages);
      const bots = new Set(state.botConversations);
      for (const msg of decrypted) {
        const resolvedId = isSavedChat(msg.chatId) || isBotId(msg.chatId) || msg.chatId.startsWith("grp_")
          ? msg.chatId
          : resolveShort(msg.chatId);
        const resolved = resolvedId !== msg.chatId ? { ...msg, chatId: resolvedId } : msg;

        if (next.has(resolved.chatId)) continue;

        if (isSavedChat(resolved.chatId) || isBotId(resolved.chatId) || resolved.chatId.startsWith("grp_")) {
          next.set(resolved.chatId, [resolved]);
          if (isBotId(resolved.chatId)) bots.add(resolved.chatId);
          continue;
        }
        let merged = false;
        for (const key of next.keys()) {
          if (key === resolved.chatId) continue;
          const isPrefix = resolved.chatId.length < key.length && key.startsWith(resolved.chatId);
          const isExtension = resolved.chatId.length > key.length && resolved.chatId.startsWith(key);
          if (isPrefix || isExtension) {
            const fullKey = isPrefix ? key : resolved.chatId;
            const shortKey = isPrefix ? resolved.chatId : key;
            const old = next.get(shortKey) ?? [];
            next.delete(shortKey);
            const current = next.get(fullKey) ?? [];
            const ids = new Set(current.map((m) => m.id));
            const fresh = old.filter((m) => !ids.has(m.id));
            next.set(fullKey, [...current, ...fresh, ...(ids.has(resolved.id) ? [] : [resolved])]);
            merged = true;
            break;
          }
        }
        if (!merged) {
          next.set(resolved.chatId, [resolved]);
        }
        if (isBotId(resolved.chatId)) bots.add(resolved.chatId);
      }
      return { messages: next, botConversations: bots };
    });
    schedulePreviewRebuild();
  },

  initWsListener: () => {
    const offMsg = novaWs.on("message", (data) => {
      try {
        const text = new TextDecoder().decode(data);
        const evt = JSON.parse(text);
        console.log("[WS:msg] JSON event type:", evt.type, evt);
        if (evt.type === "receipt") {
          const newStatus = evt.status === 2 ? "read" : "delivered";
          if (newStatus === "read") {
            let topersist: DecryptedMessage[] = [];
            set((state) => {
              const next = new Map(state.messages);
              const chat = next.get(evt.chat_id);
              if (!chat) return state;
              const fp = useAuthStore.getState().fingerprint;
              const target = chat.find((m) => m.id === evt.message_id);
              const cutoff = target ? target.timestamp : Infinity;
              const updated = chat.map((m) =>
                m.senderFingerprint === fp && m.status !== "read" && m.timestamp <= cutoff
                  ? { ...m, status: "read" as const }
                  : m
              );
              next.set(evt.chat_id, updated);
              topersist = updated.filter((m) => m.senderFingerprint === fp && m.status === "read");
              return { messages: next };
            });
            schedulePreviewRebuild();
            for (const m of topersist) {
              toStoredEncrypted(m).then(upsertMessage);
            }
          } else {
            get().updateMessageStatus(evt.chat_id, evt.message_id, newStatus);
          }
          return;
        }
        if (evt.type === "typing" && evt.fingerprint) {
          get().setTyping(evt.fingerprint);
          return;
        }
        if (evt.type === "avatar_update" && evt.fingerprint) {
          invalidateAvatarProbe(evt.fingerprint);
          const cs = useContactsStore.getState();
          const contact = cs.contacts.get(evt.fingerprint.toLowerCase());
          if (contact) {
            const avatarUrl = evt.avatarUrl || undefined;
            cs.updateContact({ ...contact, avatarUrl });
          }
          schedulePreviewRebuild();
          return;
        }
        if (evt.type === "call:offer" && evt.chatId) {
          const fp = (evt.fingerprint || evt.chatId).toLowerCase();
          const cs = useContactsStore.getState();
          const contact = cs.contacts.get(fp);
          const name = contact?.displayName || fp.slice(0, 8);
          const media = evt.media === "video" ? "video" : "voice";
          dispatchIncomingCall(evt.chatId, fp, name, media, evt.sdp);
          return;
        }
        if (evt.type === "call:missed" && evt.chatId) {
          const fp = (evt.fingerprint || evt.chatId).toLowerCase();
          dispatchMissedCall(evt.chatId, fp, evt.media === "video" ? "video" : "voice");
          return;
        }
        if (evt.type?.startsWith("call:")) return;
      } catch {
        console.log("[WS:msg] binary envelope, bytes:", data.length);
      }
      get().receiveMessage(data);
    });
    const offReconnect = novaWs.on("reconnect", () => {
      const { messages, pendingBotStart } = get();
      if (pendingBotStart) get().startBotConversation(pendingBotStart);
      for (const [chatId, msgs] of messages) {
        for (const m of msgs.filter((m) => m.status === "failed" && m.senderFingerprint !== chatId)) {
          get().updateMessageStatus(chatId, m.id, "sending");
          api.bot.sendUserMessage(chatId, m.content)
            .then(() => get().updateMessageStatus(chatId, m.id, "delivered"))
            .catch(() => get().updateMessageStatus(chatId, m.id, "failed"));
        }
      }
    });
    const onVisible = () => {
      const visible = document.visibilityState === "visible";
      novaWs.sendText(JSON.stringify({ type: visible ? "active" : "away" }));
      if (!visible) return;
      const chatId = get().activeChatId;
      if (!chatId || isSavedChat(chatId) || isBotId(chatId)) return;
      const fp = useAuthStore.getState().fingerprint;
      if (!fp || !useAuthStore.getState().isAuthenticated) return;
      const msgs = get().messages.get(chatId) ?? [];
      const fromOthers = msgs.filter((m) => m.senderFingerprint !== fp);
      if (fromOthers.length > 0) {
        const latest = fromOthers[fromOthers.length - 1];
        api.chat.ack(chatId, latest.id, latest.senderFingerprint, 2).catch(() => {});
      }
      const hasUnread = msgs.some((m) => m.senderFingerprint !== fp && m.status !== "read");
      if (hasUnread) {
        set((state) => {
          const next = new Map(state.messages);
          const chat = next.get(chatId);
          if (!chat) return state;
          next.set(chatId, chat.map((m) =>
            m.senderFingerprint !== fp && m.status !== "read" ? { ...m, status: "read" as const } : m
          ));
          return { messages: next };
        });
        schedulePreviewRebuild();
        const updated = get().messages.get(chatId) ?? [];
        for (const m of updated) {
          if (m.senderFingerprint !== fp) toStoredEncrypted(m).then(upsertMessage);
        }
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => { offMsg(); offReconnect(); document.removeEventListener("visibilitychange", onVisible); };
  },
}));
