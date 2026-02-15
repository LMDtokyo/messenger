"use client";

import { db } from "./db";
import type { StoredMessage, StoredContact } from "./db";
import { exportAll, type ExportPayload } from "./db-export";
import { encryptBackup, decryptBackup, computeChecksum } from "./backup-crypto";
import { api } from "./api";
import { useAuthStore } from "@shared/stores/auth-store";

const MAX_BACKUP_BYTES = 50 * 1024 * 1024; // 50 MB

export async function collectBackupPayload(): Promise<ExportPayload> {
  return exportAll(new Set(["settings", "contacts", "messages", "media"]));
}

export async function restoreBackupPayload(payload: ExportPayload): Promise<void> {
  await db.transaction("rw", db.messages, db.contacts, db.profile, db.avatars, async () => {
    if (payload.contacts?.length) {
      await db.contacts.bulkPut(payload.contacts as StoredContact[]);
    }
    if (payload.messages?.length) {
      await db.messages.bulkPut(payload.messages as StoredMessage[]);
    }
    if (payload.settings) {
      localStorage.setItem("nova-settings", JSON.stringify(payload.settings));
    }
  });
}

export async function uploadEncryptedBackup(
  key: CryptoKey,
  onProgress?: (phase: string, percent: number) => void,
): Promise<{ backupId: string; sizeBytes: number }> {
  const fp = useAuthStore.getState().fingerprint;
  if (!fp) throw new Error("Not authenticated");

  onProgress?.("collecting", 10);
  const payload = await collectBackupPayload();
  const json = JSON.stringify(payload);

  onProgress?.("encrypting", 40);
  const encrypted = await encryptBackup(key, json);

  if (encrypted.byteLength > MAX_BACKUP_BYTES) {
    throw new Error("Бэкап слишком большой (>50 МБ). Удалите старые сообщения.");
  }

  const checksum = await computeChecksum(encrypted);

  onProgress?.("uploading", 60);
  const { backupId, uploadUrl } = await api.backup.requestUpload(fp, encrypted.byteLength, checksum);

  await fetch(uploadUrl, {
    method: "PUT",
    body: (encrypted.buffer as ArrayBuffer).slice(encrypted.byteOffset, encrypted.byteOffset + encrypted.byteLength),
    headers: { "Content-Type": "application/octet-stream" },
  });

  onProgress?.("uploading", 90);
  await api.backup.confirm(backupId, fp);

  onProgress?.("done", 100);
  return { backupId, sizeBytes: encrypted.byteLength };
}

export async function downloadAndRestore(
  key: CryptoKey,
  onProgress?: (phase: string, percent: number) => void,
): Promise<void> {
  const fp = useAuthStore.getState().fingerprint;
  if (!fp) throw new Error("Not authenticated");

  onProgress?.("downloading", 20);
  const { downloadUrl } = await api.backup.getDownloadUrl(fp);
  const res = await fetch(downloadUrl);
  if (!res.ok) throw new Error("Ошибка загрузки бэкапа");
  const encrypted = new Uint8Array(await res.arrayBuffer());

  onProgress?.("decrypting", 50);
  const json = await decryptBackup(key, encrypted);

  onProgress?.("importing", 70);
  const payload: ExportPayload = JSON.parse(json);
  await restoreBackupPayload(payload);

  onProgress?.("done", 100);
}
