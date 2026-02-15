"use client";

import { create } from "zustand";
import { cryptoBridge } from "@shared/workers/crypto-bridge";
import { uuid } from "@shared/lib/uuid";
import { useAuthStore } from "./auth-store";

interface EncryptedMediaMeta {
  encryptedName: Uint8Array;
  encryptedType: Uint8Array;
  sizeBytes: number;
}

interface MediaUploadResult {
  mediaId: string;
  uploadUrl: string;
}

interface MediaState {
  uploading: Map<string, number>;

  prepareUpload: (file: File) => Promise<{ meta: EncryptedMediaMeta; encryptedBlob: Uint8Array }>;
  uploadMedia: (file: File) => Promise<MediaUploadResult>;
  decryptMediaMeta: (encName: Uint8Array, encType: Uint8Array) => Promise<{ name: string; type: string }>;
}

function toAB(arr: Uint8Array): ArrayBuffer {
  return arr.buffer.slice(arr.byteOffset, arr.byteOffset + arr.byteLength) as ArrayBuffer;
}

async function deriveMediaKey(): Promise<Uint8Array> {
  const { publicKey } = await cryptoBridge.getPublicKey();
  if (!publicKey) throw new Error("keys not derived");
  const raw = await crypto.subtle.digest("SHA-256", toAB(publicKey));
  return new Uint8Array(raw);
}

async function aesEncrypt(key: Uint8Array, plaintext: Uint8Array): Promise<Uint8Array> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cryptoKey = await crypto.subtle.importKey("raw", toAB(key), "AES-GCM", false, ["encrypt"]);
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, cryptoKey, toAB(plaintext));
  const result = new Uint8Array(12 + ct.byteLength);
  result.set(iv, 0);
  result.set(new Uint8Array(ct), 12);
  return result;
}

async function aesDecrypt(key: Uint8Array, ciphertext: Uint8Array): Promise<Uint8Array> {
  const iv = ciphertext.slice(0, 12);
  const data = ciphertext.slice(12);
  const cryptoKey = await crypto.subtle.importKey("raw", toAB(key), "AES-GCM", false, ["decrypt"]);
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, cryptoKey, toAB(data));
  return new Uint8Array(pt);
}

export const useMediaStore = create<MediaState>()((set, get) => ({
  uploading: new Map(),

  prepareUpload: async (file) => {
    const mediaKey = await deriveMediaKey();
    const encoder = new TextEncoder();

    const encryptedName = await aesEncrypt(mediaKey, encoder.encode(file.name));
    const encryptedType = await aesEncrypt(mediaKey, encoder.encode(file.type));

    const fileBytes = new Uint8Array(await file.arrayBuffer());
    const encryptedBlob = await aesEncrypt(mediaKey, fileBytes);

    return {
      meta: { encryptedName, encryptedType, sizeBytes: encryptedBlob.length },
      encryptedBlob,
    };
  },

  uploadMedia: async (file) => {
    const fp = useAuthStore.getState().fingerprint;
    if (!fp) throw new Error("not authenticated");

    const uploadId = uuid();
    set((s) => {
      const next = new Map(s.uploading);
      next.set(uploadId, 0);
      return { uploading: next };
    });

    try {
      const { meta, encryptedBlob } = await get().prepareUpload(file);
      const hashBuf = await crypto.subtle.digest("SHA-256", toAB(encryptedBlob));
      const encryptedHash = new Uint8Array(hashBuf);

      const mediaId = uuid();
      const uploadUrl = `/api/media/upload/${mediaId}`;

      set((s) => {
        const next = new Map(s.uploading);
        next.set(uploadId, 100);
        return { uploading: next };
      });

      return { mediaId, uploadUrl };
    } finally {
      set((s) => {
        const next = new Map(s.uploading);
        next.delete(uploadId);
        return { uploading: next };
      });
    }
  },

  decryptMediaMeta: async (encName, encType) => {
    const mediaKey = await deriveMediaKey();
    const decoder = new TextDecoder();
    const name = decoder.decode(await aesDecrypt(mediaKey, encName));
    const type = decoder.decode(await aesDecrypt(mediaKey, encType));
    return { name, type };
  },
}));
