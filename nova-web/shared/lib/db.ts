"use client";

import Dexie, { type Table } from "dexie";
import type { MessageStatus } from "@entities/message/types";
import { decryptBlob } from "./storage-crypto";
import { getStorageKey, hasStorageKey } from "./storage-key-provider";

export interface StoredMessage {
  id: string;
  seq: number;
  chatId: string;
  senderFingerprint: string;
  content: string;
  timestamp: number;
  status: MessageStatus;
  sealedSender: boolean;
  isSaved?: 1;
  spoilerMarks?: string;
  attachments?: string;
  inlineButtons?: string;
  replyTo?: string;
  ttlSeconds?: number;
  expiresAt?: number;
  callEvent?: string;
}

export interface StoredAttachment {
  id: string;
  messageId: string;
  chatId: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  blob: Blob | Uint8Array;
  createdAt: number;
  encrypted?: boolean;
}

export interface StoredContact {
  fingerprint: string;
  displayName: string;
  publicKey: string;
  avatarUrl?: string;
  addedAt: number;
  verified: boolean;
  pendingSync?: boolean;
}

export interface StoredKeyMaterial {
  id: string;
  encryptedPrivateKey: Uint8Array;
  publicKey: Uint8Array;
  createdAt: number;
}

export interface StoredProfile {
  id: string;
  displayName: string;
  statusEmoji: string;
  statusText: string;
  updatedAt: number;
}

export interface StoredAvatar {
  id: string;
  blob: Blob;
  mimeType: string;
  updatedAt: number;
}

export interface StoredSkippedKeys {
  sessionId: string;
  data: Uint8Array;
  updatedAt: number;
}

class NovaDatabase extends Dexie {
  messages!: Table<StoredMessage, string>;
  contacts!: Table<StoredContact, string>;
  keys!: Table<StoredKeyMaterial, string>;
  profile!: Table<StoredProfile, string>;
  avatars!: Table<StoredAvatar, string>;
  skippedKeys!: Table<StoredSkippedKeys, string>;
  attachments!: Table<StoredAttachment, string>;

  constructor() {
    super("nova-messages");
    this.version(1).stores({
      messages: "id, chatId, timestamp, [chatId+timestamp]",
      contacts: "fingerprint",
      keys: "id",
    });
    this.version(2).stores({
      messages: "id, chatId, timestamp, [chatId+timestamp]",
      contacts: "fingerprint",
      keys: "id",
      profile: "id",
      avatars: "id",
    });
    this.version(3).stores({
      messages: "id, chatId, timestamp, [chatId+timestamp], isSaved",
      contacts: "fingerprint",
      keys: "id",
      profile: "id",
      avatars: "id",
    });
    this.version(4).stores({
      messages: "id, chatId, timestamp, [chatId+timestamp], isSaved",
      contacts: "fingerprint",
      keys: "id",
      profile: "id",
      avatars: "id",
      skippedKeys: "sessionId",
    });
    this.version(5).stores({
      messages: "id, chatId, timestamp, [chatId+timestamp], isSaved",
      contacts: "fingerprint",
      keys: "id",
      profile: "id",
      avatars: "id",
      skippedKeys: "sessionId, updatedAt",
    });
    this.version(6).stores({
      messages: "id, chatId, timestamp, [chatId+timestamp], isSaved, expiresAt",
      contacts: "fingerprint",
      keys: "id",
      profile: "id",
      avatars: "id",
      skippedKeys: "sessionId, updatedAt",
      attachments: "id, messageId, chatId",
    });
    this.version(7)
      .stores({
        messages: "id, chatId, timestamp, [chatId+timestamp], [chatId+seq], isSaved, expiresAt",
        contacts: "fingerprint",
        keys: "id",
        profile: "id",
        avatars: "id",
        skippedKeys: "sessionId, updatedAt",
        attachments: "id, messageId, chatId",
      })
      .upgrade(async (tx) => {
        await tx.table("messages").toCollection().modify((msg: StoredMessage) => {
          if (msg.timestamp < 1e12) msg.timestamp = msg.timestamp * 1000;
          msg.seq = msg.timestamp;
        });
      });
    this.version(8)
      .stores({
        messages: "id, chatId, timestamp, [chatId+timestamp], [chatId+seq], isSaved, expiresAt",
        contacts: "fingerprint",
        keys: "id",
        profile: "id",
        avatars: "id",
        skippedKeys: "sessionId, updatedAt",
        attachments: "id, messageId, chatId",
      })
      .upgrade(async (tx) => {
        await tx.table("attachments").toCollection().modify((att: StoredAttachment) => {
          if (att.encrypted === undefined) att.encrypted = false;
        });
      });
  }
}

let _lastSeq = 0;

export function nextSeq(): number {
  const now = Date.now();
  _lastSeq = now > _lastSeq ? now : _lastSeq + 1;
  return _lastSeq;
}

export const db = new NovaDatabase();

export async function getMessagesByChatId(
  chatId: string,
  limit = 200
): Promise<StoredMessage[]> {
  return db.messages
    .where("[chatId+seq]")
    .between([chatId, Dexie.minKey], [chatId, Dexie.maxKey])
    .reverse()
    .limit(limit)
    .toArray()
    .then((msgs) => msgs.reverse());
}

export async function getOlderMessages(
  chatId: string,
  beforeSeq: number,
  limit = 100
): Promise<StoredMessage[]> {
  return db.messages
    .where("[chatId+seq]")
    .between([chatId, Dexie.minKey], [chatId, beforeSeq], true, false)
    .reverse()
    .limit(limit)
    .toArray()
    .then((msgs) => msgs.reverse());
}

export async function upsertMessage(msg: StoredMessage): Promise<void> {
  await db.messages.put(msg);
}

export async function upsertMessages(msgs: StoredMessage[]): Promise<void> {
  await db.messages.bulkPut(msgs);
}

export async function getSavedMessages(limit = 50): Promise<StoredMessage[]> {
  return db.messages
    .where("isSaved")
    .equals(1)
    .reverse()
    .limit(limit)
    .toArray();
}

export async function getAllContacts(): Promise<StoredContact[]> {
  return db.contacts.toArray();
}

export async function upsertContact(contact: StoredContact): Promise<void> {
  await db.contacts.put(contact);
}

export async function deleteContact(fingerprint: string): Promise<void> {
  await db.contacts.delete(fingerprint);
}

export async function saveProfile(profile: StoredProfile): Promise<void> {
  await db.profile.put(profile);
}

export async function loadProfile(id: string): Promise<StoredProfile | undefined> {
  return db.profile.get(id);
}

export async function saveAvatarBlob(id: string, blob: Blob): Promise<void> {
  await db.avatars.put({
    id,
    blob,
    mimeType: blob.type,
    updatedAt: Date.now(),
  });
}

export async function loadAvatarBlob(id: string): Promise<Blob | null> {
  const record = await db.avatars.get(id);
  return record?.blob ?? null;
}

export async function deleteAvatarBlob(id: string): Promise<void> {
  await db.avatars.delete(id);
}

export async function saveSkippedKeys(sessionId: string, data: Uint8Array): Promise<void> {
  await db.skippedKeys.put({ sessionId, data, updatedAt: Date.now() });
}

export async function getSkippedKeys(sessionId: string): Promise<Uint8Array | null> {
  const record = await db.skippedKeys.get(sessionId);
  return record?.data ?? null;
}

const SKIPPED_KEYS_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 168 hours

export async function cleanOldSkippedKeys(): Promise<number> {
  const cutoff = Date.now() - SKIPPED_KEYS_TTL_MS;
  return db.skippedKeys.where("updatedAt").below(cutoff).delete();
}

export async function saveAttachment(att: StoredAttachment): Promise<void> {
  await db.attachments.put(att);
}

export async function saveAttachments(atts: StoredAttachment[]): Promise<void> {
  await db.attachments.bulkPut(atts);
}

export async function getAttachmentsByMessage(messageId: string): Promise<StoredAttachment[]> {
  return db.attachments.where("messageId").equals(messageId).toArray();
}

export async function getAttachmentBlob(attachmentId: string): Promise<Blob | null> {
  const record = await db.attachments.get(attachmentId);
  if (!record) return null;
  if (record.encrypted && record.blob instanceof Uint8Array && hasStorageKey()) {
    const decrypted = await decryptBlob(getStorageKey(), record.blob);
    return new Blob([decrypted], { type: record.mimeType });
  }
  if (record.blob instanceof Blob) return record.blob;
  return new Blob([record.blob as BlobPart], { type: record.mimeType });
}

export async function resolveFullChatId(shortId: string): Promise<string> {
  const chatIds = await db.messages.orderBy("chatId").uniqueKeys();
  for (const cid of chatIds) {
    const s = String(cid);
    if (s.length > shortId.length && s.startsWith(shortId)) return s;
  }
  const contacts = await db.contacts.toArray();
  for (const c of contacts) {
    if (c.fingerprint.startsWith(shortId)) return c.fingerprint;
  }
  return shortId;
}

export async function getLastMessagePerChat(): Promise<StoredMessage[]> {
  const chatIds = await db.messages.orderBy("chatId").uniqueKeys();
  const results: StoredMessage[] = [];
  for (const chatId of chatIds) {
    const msg = await db.messages
      .where("[chatId+seq]")
      .between([chatId, Dexie.minKey], [chatId, Dexie.maxKey])
      .reverse()
      .first();
    if (msg) results.push(msg);
  }
  return results;
}

export async function deleteExpiredMessages(): Promise<number> {
  const now = Date.now();
  const expired = await db.messages
    .where("expiresAt")
    .below(now)
    .toArray();
  if (expired.length === 0) return 0;
  const ids = expired.map((m) => m.id);
  await db.messages.bulkDelete(ids);
  for (const id of ids) {
    const atts = await db.attachments.where("messageId").equals(id).toArray();
    if (atts.length) await db.attachments.bulkDelete(atts.map((a) => a.id));
  }
  return ids.length;
}

export async function deleteMessageById(id: string): Promise<void> {
  await db.messages.delete(id);
}

export async function deleteMessagesByChatId(chatId: string): Promise<number> {
  const msgs = await db.messages.where("chatId").equals(chatId).toArray();
  if (msgs.length === 0) return 0;
  const ids = msgs.map((m) => m.id);
  await db.messages.bulkDelete(ids);
  for (const id of ids) {
    const atts = await db.attachments.where("messageId").equals(id).toArray();
    if (atts.length) await db.attachments.bulkDelete(atts.map((a) => a.id));
  }
  return ids.length;
}

export async function clearAllData(): Promise<void> {
  await db.delete();
}

