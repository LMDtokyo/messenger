import type {
  DecryptedMessage, ChatPreview, Attachment,
} from "@entities/message/types";
import type { StoredMessage, StoredAttachment } from "@shared/lib/db";
import { saveAttachments } from "@shared/lib/db";
import { isBotId } from "@shared/config/novafather";
import { uuid } from "@shared/lib/uuid";
import { api } from "@shared/lib/api";
import { encryptBlob, encryptField, decryptField } from "@shared/lib/storage-crypto";
import { getStorageKey, hasStorageKey, waitForStorageKey } from "@shared/lib/storage-key-provider";
import { useAuthStore } from "./auth-store";
import { useContactsStore } from "./contacts-store";

export const SAVED_CHAT_PREFIX = "saved_";
const SHORT_ID_LEN = 8;

export function getSavedChatId(): string | null {
  const fp = useAuthStore.getState().fingerprint;
  return fp ? `${SAVED_CHAT_PREFIX}${fp}` : null;
}

export function isSavedChat(chatId: string): boolean {
  return chatId.startsWith(SAVED_CHAT_PREFIX);
}

export function toShortId(chatId: string): string {
  if (chatId.startsWith(SAVED_CHAT_PREFIX)) {
    return SAVED_CHAT_PREFIX + chatId.slice(SAVED_CHAT_PREFIX.length, SAVED_CHAT_PREFIX.length + SHORT_ID_LEN);
  }
  return chatId.slice(0, SHORT_ID_LEN);
}

export function chatHref(chatId: string): string {
  return `/chat/${toShortId(chatId)}`;
}

export function resolveFullId(
  shortId: string,
  chatPreviews: { chatId: string; fingerprint: string }[],
): string {
  if (shortId.length > SHORT_ID_LEN) return shortId;
  const found = chatPreviews.find(
    (p) => p.chatId === shortId || p.chatId.startsWith(shortId),
  );
  if (found) return found.fingerprint;
  const contact = Array.from(useContactsStore.getState().contacts.keys()).find(
    (fp) => fp.startsWith(shortId),
  );
  return contact ?? shortId;
}

export function toStored(msg: DecryptedMessage): StoredMessage {
  return {
    id: msg.id,
    seq: msg.seq,
    chatId: msg.chatId,
    senderFingerprint: msg.senderFingerprint,
    content: msg.content,
    timestamp: msg.timestamp,
    status: msg.status,
    sealedSender: msg.sealedSender,
    isSaved: msg.isSaved ? 1 : undefined,
    spoilerMarks: msg.spoilerMarks?.length ? JSON.stringify(msg.spoilerMarks) : undefined,
    attachments: msg.attachments?.length ? JSON.stringify(msg.attachments) : undefined,
    inlineButtons: msg.inlineButtons?.length ? JSON.stringify(msg.inlineButtons) : undefined,
    replyTo: msg.replyTo ? JSON.stringify(msg.replyTo) : undefined,
    ttlSeconds: msg.ttlSeconds,
    expiresAt: msg.expiresAt,
    callEvent: msg.callEvent ? JSON.stringify(msg.callEvent) : undefined,
  };
}

export async function toStoredEncrypted(msg: DecryptedMessage): Promise<StoredMessage> {
  const base = toStored(msg);
  if (!hasStorageKey()) await waitForStorageKey();
  if (!hasStorageKey()) return base;
  const key = getStorageKey();
  const [content, senderFp] = await Promise.all([
    encryptField(key, base.content),
    encryptField(key, base.senderFingerprint),
  ]);
  return { ...base, content, senderFingerprint: senderFp };
}

export function toDecrypted(s: StoredMessage): DecryptedMessage {
  return {
    id: s.id,
    seq: s.seq,
    chatId: s.chatId,
    senderFingerprint: s.senderFingerprint,
    content: s.content,
    timestamp: s.timestamp,
    status: s.status,
    sealedSender: s.sealedSender,
    isSaved: s.isSaved === 1,
    spoilerMarks: s.spoilerMarks ? JSON.parse(s.spoilerMarks) : undefined,
    attachments: s.attachments ? JSON.parse(s.attachments) : undefined,
    inlineButtons: s.inlineButtons ? JSON.parse(s.inlineButtons) : undefined,
    replyTo: s.replyTo ? JSON.parse(s.replyTo) : undefined,
    ttlSeconds: s.ttlSeconds,
    expiresAt: s.expiresAt,
    callEvent: s.callEvent ? JSON.parse(s.callEvent) : undefined,
  };
}

export async function toDecryptedSecure(s: StoredMessage): Promise<DecryptedMessage> {
  const base = toDecrypted(s);
  const hasEnc = s.content?.startsWith("enc:") || s.senderFingerprint?.startsWith("enc:");
  if (!hasStorageKey() && hasEnc) await waitForStorageKey();
  if (!hasStorageKey()) return base;
  const key = getStorageKey();
  try {
    const [content, senderFp] = await Promise.all([
      decryptField(key, s.content),
      decryptField(key, s.senderFingerprint),
    ]);
    return { ...base, content, senderFingerprint: senderFp };
  } catch {
    return base;
  }
}

export function filesToAttachments(files: File[]): Attachment[] {
  return files.map((f) => ({
    id: uuid(),
    name: f.name,
    mimeType: f.type || "application/octet-stream",
    sizeBytes: f.size,
  }));
}

export async function persistAttachments(
  messageId: string, chatId: string,
  files: File[], attachments: Attachment[],
): Promise<void> {
  const canEncrypt = hasStorageKey();
  const records: StoredAttachment[] = [];
  for (let i = 0; i < files.length; i++) {
    const f = files[i];
    let blobData: Blob | Uint8Array = f;
    let encrypted = false;
    if (canEncrypt) {
      const ab = await f.arrayBuffer();
      blobData = await encryptBlob(getStorageKey(), ab);
      encrypted = true;
    }
    records.push({
      id: attachments[i].id,
      messageId,
      chatId,
      name: f.name,
      mimeType: f.type || "application/octet-stream",
      sizeBytes: f.size,
      blob: blobData,
      createdAt: Date.now(),
      encrypted,
    });
  }
  await saveAttachments(records);
}

export async function uploadAttachments(
  files: File[], attachments: Attachment[],
): Promise<Attachment[]> {
  const fp = useAuthStore.getState().fingerprint;
  if (!fp) return attachments;
  const result: Attachment[] = [];
  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const att = attachments[i];
    try {
      const { mediaId, uploadUrl } = await api.media.requestUpload(
        fp, file.size, file.type || "application/octet-stream",
      );
      const putResp = await fetch(uploadUrl, { method: "PUT", body: file });
      if (!putResp.ok) throw new Error(`upload failed: ${putResp.status}`);
      await api.media.confirmUpload(mediaId, fp, "");
      result.push({ ...att, mediaId });
    } catch {
      result.push(att);
    }
  }
  return result;
}

export function buildPreviews(
  messages: Map<string, DecryptedMessage[]>,
  botConversations?: Set<string>,
): ChatPreview[] {
  const previews: ChatPreview[] = [];
  const seenFp = new Map<string, number>();
  const myFp = useAuthStore.getState().fingerprint;
  const contacts = useContactsStore.getState().contacts;

  for (const [chatId, msgs] of messages) {
    if (msgs.length === 0) continue;
    const last = msgs[msgs.length - 1];

    if (isSavedChat(chatId)) continue;

    let fingerprint = chatId;
    let contact = contacts.get(chatId.toLowerCase());
    if (!contact && chatId.length < 64) {
      for (const [fp, c] of contacts) {
        if (fp.startsWith(chatId.toLowerCase())) {
          fingerprint = fp;
          contact = c;
          break;
        }
      }
    }

    const fpKey = fingerprint.toLowerCase();
    let dupIdx: number | undefined = seenFp.get(fpKey);
    if (dupIdx === undefined) {
      for (const [seen, idx] of seenFp) {
        if (fpKey.startsWith(seen) || seen.startsWith(fpKey)) {
          dupIdx = idx;
          break;
        }
      }
    }
    if (dupIdx !== undefined) {
      const existing = previews[dupIdx];
      if ((last.timestamp ?? 0) > (existing.lastMessageTime ?? 0)) {
        // keep newer — will replace below
      } else {
        continue;
      }
    }

    let preview: string;
    if (last.callEvent) {
      const ml = last.callEvent.media === "video" ? "Видеозвонок" : "Голосовой звонок";
      switch (last.callEvent.endReason) {
        case "completed": preview = `📞 ${ml}`; break;
        case "missed": case "cancelled": preview = "📞 Пропущенный звонок"; break;
        case "rejected": preview = "📞 Отклонённый звонок"; break;
        case "busy": preview = "📞 Абонент занят"; break;
        case "failed": preview = "📞 Не удалось позвонить"; break;
        default: preview = `📞 ${ml}`;
      }
    } else if (last.attachments?.length) {
      preview = last.attachments[0].isVoice
        ? "🎤 Голосовое сообщение"
        : `📎 ${last.attachments[0].name}`;
    } else {
      preview = last.content;
    }

    const entry: ChatPreview = {
      chatId: fingerprint.length > chatId.length ? fingerprint : chatId,
      fingerprint,
      displayName: contact?.displayName || fingerprint.slice(0, 8),
      avatarUrl: contact?.avatarUrl,
      lastMessage: preview,
      lastMessageTime: last.timestamp,
      unreadCount: msgs.filter((m) => m.senderFingerprint !== myFp && m.status !== "read").length,
      online: false,
      sealedSender: last.sealedSender,
      isBot: botConversations?.has(chatId) || isBotId(chatId),
    };

    if (dupIdx !== undefined) {
      previews[dupIdx] = entry;
    } else {
      seenFp.set(fpKey, previews.length);
      previews.push(entry);
    }
  }
  return previews.sort((a, b) => (b.lastMessageTime ?? 0) - (a.lastMessageTime ?? 0));
}
