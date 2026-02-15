"use client";

import { create } from "zustand";
import {
  db,
  getAllContacts,
  upsertContact as dbUpsertContact,
  deleteContact as dbDeleteContact,
  type StoredContact,
} from "@shared/lib/db";
import { api, ApiError, type ContactDTO } from "@shared/lib/api";

export interface Contact {
  fingerprint: string;
  displayName: string;
  publicKey: string;
  avatarUrl?: string;
  addedAt: number;
  verified: boolean;
}

const SYNC_THROTTLE_MS = 30_000;

interface ContactsState {
  contacts: Map<string, Contact>;
  isLoaded: boolean;
  lastSyncAt: number;
  lastSyncAttempt: number;
  syncDisabled: boolean;

  loadContacts: () => Promise<void>;
  addContact: (contact: Contact) => Promise<void>;
  removeContact: (fingerprint: string) => Promise<void>;
  updateContact: (contact: Contact) => Promise<void>;
  syncWithServer: () => Promise<void>;
  getPublicKey: (fingerprint: string) => Uint8Array | null;
}

function hexToUint8(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.substring(i, i + 2), 16);
  }
  return bytes;
}

function contactToStored(c: Contact, pendingSync = false): StoredContact {
  return {
    fingerprint: c.fingerprint,
    displayName: c.displayName,
    publicKey: c.publicKey,
    avatarUrl: c.avatarUrl,
    addedAt: c.addedAt,
    verified: c.verified,
    pendingSync,
  };
}

function storedToContact(s: StoredContact): Contact {
  return {
    fingerprint: s.fingerprint,
    displayName: s.displayName,
    publicKey: s.publicKey,
    avatarUrl: s.avatarUrl,
    addedAt: s.addedAt,
    verified: s.verified,
  };
}

function contactToDTO(c: Contact): ContactDTO {
  return {
    fingerprint: c.fingerprint,
    displayName: c.displayName,
    publicKey: c.publicKey,
    avatarUrl: c.avatarUrl,
    addedAt: c.addedAt,
    verified: c.verified,
  };
}

function dtoToContact(d: ContactDTO): Contact {
  return {
    fingerprint: d.fingerprint,
    displayName: d.displayName,
    publicKey: d.publicKey,
    avatarUrl: d.avatarUrl,
    addedAt: d.addedAt ?? Date.now(),
    verified: d.verified,
  };
}

export const useContactsStore = create<ContactsState>()((set, get) => ({
  contacts: new Map(),
  isLoaded: false,
  lastSyncAt: 0,
  lastSyncAttempt: 0,
  syncDisabled: false,

  loadContacts: async () => {
    const stored = await getAllContacts();
    const map = new Map<string, Contact>();
    for (const s of stored) {
      const c = storedToContact(s);
      c.fingerprint = c.fingerprint.toLowerCase();
      map.set(c.fingerprint, c);
    }
    set({ contacts: map, isLoaded: true });

    get().syncWithServer().catch(() => {});
  },

  addContact: async (contact) => {
    if (get().contacts.has(contact.fingerprint)) return;

    let pubKey = contact.publicKey;
    if (!pubKey) {
      try {
        const bundle = await api.keys.getBundle(contact.fingerprint);
        pubKey = bundle.identityKey;
      } catch {
        // key bundle not available yet
      }
    }

    const enriched = { ...contact, publicKey: pubKey, fingerprint: contact.fingerprint.toLowerCase() };
    set((state) => {
      const next = new Map(state.contacts);
      next.set(enriched.fingerprint, enriched);
      return { contacts: next };
    });
    await dbUpsertContact(contactToStored(enriched, true));
    api.user
      .addContact(contactToDTO(enriched))
      .then(() => dbUpsertContact(contactToStored(enriched, false)))
      .catch(() => {});
  },

  removeContact: async (fingerprint) => {
    set((state) => {
      const next = new Map(state.contacts);
      next.delete(fingerprint);
      return { contacts: next };
    });
    await dbDeleteContact(fingerprint);
    api.user.removeContact(fingerprint).catch(() => {});
  },

  updateContact: async (contact) => {
    set((state) => {
      const next = new Map(state.contacts);
      next.set(contact.fingerprint, contact);
      return { contacts: next };
    });
    await dbUpsertContact(contactToStored(contact, true));
    api.user
      .updateContact(contactToDTO(contact))
      .then(() => dbUpsertContact(contactToStored(contact, false)))
      .catch(() => {});
  },

  syncWithServer: async () => {
    const { contacts, lastSyncAt, syncDisabled, lastSyncAttempt } = get();

    if (syncDisabled) return;
    if (Date.now() - lastSyncAttempt < SYNC_THROTTLE_MS) return;

    set({ lastSyncAttempt: Date.now() });

    let resp;
    try {
      const localArr = Array.from(contacts.values()).map(contactToDTO);
      resp = await api.user.syncContacts(localArr, lastSyncAt);
    } catch (err) {
      if (err instanceof ApiError && err.isNotFound) {
        set({ syncDisabled: true });
      }
      return;
    }

    const next = new Map(contacts);

    for (const fp of resp.deletedFingerprints ?? []) {
      const existing = await db.contacts.get(fp);
      if (existing?.pendingSync) continue;
      next.delete(fp);
      dbDeleteContact(fp).catch(() => {});
    }

    for (const dto of resp.contacts ?? []) {
      const existing = await db.contacts.get(dto.fingerprint);
      if (existing?.pendingSync) continue;
      const c = dtoToContact(dto);
      c.fingerprint = c.fingerprint.toLowerCase();
      next.set(c.fingerprint, c);
      dbUpsertContact(contactToStored(c, false)).catch(() => {});
    }

    set({ contacts: next, lastSyncAt: resp.serverTimestamp ?? Date.now() });
  },

  getPublicKey: (fingerprint) => {
    const c = get().contacts.get(fingerprint.toLowerCase());
    if (!c?.publicKey) return null;
    return hexToUint8(c.publicKey);
  },
}));

export function findContact(fp: string): Contact | undefined {
  return useContactsStore.getState().contacts.get(fp.toLowerCase());
}
