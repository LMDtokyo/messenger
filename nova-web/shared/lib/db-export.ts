import { db } from "./db";
import type { StoredContact, StoredMessage } from "./db";

export interface ExportPayload {
  version: number;
  exportedAt: number;
  settings?: Record<string, unknown>;
  contacts?: StoredContact[];
  messages?: StoredMessage[];
  mediaIndex?: { id: string; mimeType: string; updatedAt: number }[];
}

export async function exportAll(
  categories: Set<string>,
): Promise<ExportPayload> {
  const payload: ExportPayload = {
    version: 1,
    exportedAt: Date.now(),
  };

  if (categories.has("settings")) {
    const raw = localStorage.getItem("nova-settings");
    payload.settings = raw ? JSON.parse(raw) : {};
  }

  if (categories.has("contacts")) {
    payload.contacts = await db.contacts.toArray();
  }

  if (categories.has("messages")) {
    payload.messages = await db.messages.toArray();
  }

  if (categories.has("media")) {
    const avatars = await db.avatars.toArray();
    payload.mediaIndex = avatars.map((a) => ({
      id: a.id,
      mimeType: a.mimeType,
      updatedAt: a.updatedAt,
    }));
  }

  return payload;
}
