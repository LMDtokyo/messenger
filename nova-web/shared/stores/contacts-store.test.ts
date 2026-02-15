import "fake-indexeddb/auto";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { db, upsertContact, type StoredContact } from "@shared/lib/db";

const mockApi = {
  user: {
    addContact: vi.fn().mockResolvedValue({}),
    removeContact: vi.fn().mockResolvedValue({}),
    updateContact: vi.fn().mockResolvedValue({}),
    syncContacts: vi.fn().mockResolvedValue({
      contacts: [],
      deletedFingerprints: [],
      serverTimestamp: Date.now(),
    }),
    getContacts: vi.fn().mockResolvedValue([]),
    saveSettings: vi.fn().mockResolvedValue({}),
    loadSettings: vi.fn().mockResolvedValue({}),
  },
};

vi.mock("@shared/lib/api", () => ({
  api: mockApi,
}));

async function importStore() {
  const mod = await import("./contacts-store");
  return mod.useContactsStore;
}

function makeContact(fp: string, name: string): StoredContact {
  return {
    fingerprint: fp,
    displayName: name,
    publicKey: "pk-" + fp,
    addedAt: Date.now(),
    verified: false,
  };
}

describe("Delta Sync Integrity — pendingSync", () => {
  beforeEach(async () => {
    await db.contacts.clear();
    vi.clearAllMocks();
  });

  it("pendingSync contact NOT overwritten by server sync", async () => {
    await upsertContact({ ...makeContact("fp-1", "Local"), pendingSync: true });

    mockApi.user.syncContacts.mockResolvedValueOnce({
      contacts: [
        {
          fingerprint: "fp-1",
          displayName: "Server OLD",
          publicKey: "pk-fp-1",
          addedAt: Date.now(),
          verified: false,
        },
      ],
      deletedFingerprints: [],
      serverTimestamp: Date.now(),
    });

    const useStore = await importStore();
    const store = useStore.getState();
    await store.syncWithServer();

    const stored = await db.contacts.get("fp-1");
    expect(stored).toBeDefined();
    expect(stored!.displayName).toBe("Local");
    expect(stored!.pendingSync).toBe(true);
  });

  it("non-pending contact IS overwritten by server sync", async () => {
    await upsertContact({
      ...makeContact("fp-2", "Old"),
      pendingSync: false,
    });

    mockApi.user.syncContacts.mockResolvedValueOnce({
      contacts: [
        {
          fingerprint: "fp-2",
          displayName: "New Server",
          publicKey: "pk-fp-2",
          addedAt: Date.now(),
          verified: true,
        },
      ],
      deletedFingerprints: [],
      serverTimestamp: Date.now(),
    });

    const useStore = await importStore();
    const store = useStore.getState();

    const map = new Map();
    map.set("fp-2", {
      fingerprint: "fp-2",
      displayName: "Old",
      publicKey: "pk-fp-2",
      addedAt: Date.now(),
      verified: false,
    });
    useStore.setState({ contacts: map, isLoaded: true, lastSyncAt: 0 });

    await useStore.getState().syncWithServer();

    const stored = await db.contacts.get("fp-2");
    expect(stored).toBeDefined();
    expect(stored!.displayName).toBe("New Server");
    expect(stored!.pendingSync).toBe(false);
  });

  it("pendingSync cleared after API ACK", async () => {
    await upsertContact({
      ...makeContact("fp-3", "Pending"),
      pendingSync: true,
    });

    let stored = await db.contacts.get("fp-3");
    expect(stored!.pendingSync).toBe(true);

    await upsertContact({
      ...makeContact("fp-3", "Pending"),
      pendingSync: false,
    });

    stored = await db.contacts.get("fp-3");
    expect(stored!.pendingSync).toBe(false);
  });

  it("server delete does NOT remove pendingSync contact", async () => {
    await upsertContact({
      ...makeContact("fp-4", "Keep Me"),
      pendingSync: true,
    });

    mockApi.user.syncContacts.mockResolvedValueOnce({
      contacts: [],
      deletedFingerprints: ["fp-4"],
      serverTimestamp: Date.now(),
    });

    const useStore = await importStore();
    const map = new Map();
    map.set("fp-4", {
      fingerprint: "fp-4",
      displayName: "Keep Me",
      publicKey: "pk-fp-4",
      addedAt: Date.now(),
      verified: false,
    });
    useStore.setState({ contacts: map, isLoaded: true, lastSyncAt: 0 });

    await useStore.getState().syncWithServer();

    const stored = await db.contacts.get("fp-4");
    expect(stored).toBeDefined();
    expect(stored!.displayName).toBe("Keep Me");
  });
});
