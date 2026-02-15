"use client";

import type { CryptoRequest, CryptoResponse, PreKeyBundleJS } from "./crypto-types";
import { uuid } from "@shared/lib/uuid";

type Pending = {
  resolve: (value: CryptoResponse) => void;
  reject: (error: Error) => void;
};

let worker: Worker | null = null;
let workerToken: string | null = null;
const pending = new Map<string, Pending>();

function getWorker(): Worker {
  if (!worker) {
    workerToken = uuid();
    worker = new Worker(new URL("./crypto.worker.ts", import.meta.url), { type: "module" });
    worker.postMessage({ type: "WORKER_INIT", _token: workerToken });
    worker.onmessage = (e: MessageEvent<CryptoResponse>) => {
      const p = pending.get(e.data.id);
      if (!p) return;
      pending.delete(e.data.id);
      if (e.data.type === "ERROR") {
        p.reject(new Error(e.data.error));
      } else {
        p.resolve(e.data);
      }
    };
    worker.onerror = (e) => {
      console.error("[CryptoBridge] Worker error:", e.message);
      pending.forEach((p) => p.reject(new Error(e.message)));
      pending.clear();
    };
  }
  return worker;
}

function send<T extends CryptoResponse>(req: CryptoRequest): Promise<T> {
  return new Promise((resolve, reject) => {
    pending.set(req.id, { resolve: resolve as (v: CryptoResponse) => void, reject });
    getWorker().postMessage({ ...req, _token: workerToken });
  });
}

function id(): string {
  return uuid();
}

export const cryptoBridge = {
  async deriveKeys(seedPhrase: string) {
    const res = await send<Extract<CryptoResponse, { type: "DERIVE_KEYS_RESULT" }>>({
      type: "DERIVE_KEYS", id: id(), seedPhrase,
    });
    return { publicKey: res.publicKey, fingerprint: res.fingerprint };
  },

  async sign(message: Uint8Array) {
    const res = await send<Extract<CryptoResponse, { type: "SIGN_RESULT" }>>({
      type: "SIGN", id: id(), message,
    });
    return res.signature;
  },

  async encrypt(plaintext: Uint8Array, recipientPubKey: Uint8Array) {
    const res = await send<Extract<CryptoResponse, { type: "ENCRYPT_RESULT" }>>({
      type: "ENCRYPT", id: id(), plaintext, recipientPubKey,
    });
    return { ciphertext: res.ciphertext, nonce: res.nonce };
  },

  async decrypt(ciphertext: Uint8Array, senderPubKey: Uint8Array) {
    const res = await send<Extract<CryptoResponse, { type: "DECRYPT_RESULT" }>>({
      type: "DECRYPT", id: id(), ciphertext, senderPubKey,
    });
    return res.plaintext;
  },

  async computePoW(nonce: Uint8Array, difficulty: number) {
    const res = await send<Extract<CryptoResponse, { type: "POW_RESULT" }>>({
      type: "COMPUTE_POW", id: id(), nonce, difficulty,
    });
    return res.counter;
  },

  async getPublicKey() {
    const res = await send<Extract<CryptoResponse, { type: "PUBLIC_KEY_RESULT" }>>({
      type: "GET_PUBLIC_KEY", id: id(),
    });
    return { publicKey: res.publicKey, fingerprint: res.fingerprint };
  },

  async clearKeys() {
    await send({ type: "CLEAR_KEYS", id: id() });
    worker?.terminate();
    worker = null;
    workerToken = null;
  },

  async generateMnemonic() {
    const res = await send<Extract<CryptoResponse, { type: "MNEMONIC_RESULT" }>>({
      type: "GENERATE_MNEMONIC", id: id(),
    });
    return res.phrase;
  },

  async validateMnemonic(phrase: string) {
    const res = await send<Extract<CryptoResponse, { type: "VALIDATE_RESULT" }>>({
      type: "VALIDATE_MNEMONIC", id: id(), phrase,
    });
    return res.valid;
  },

  async getWordSuggestions(prefix: string, limit = 5) {
    const res = await send<Extract<CryptoResponse, { type: "SUGGESTIONS_RESULT" }>>({
      type: "WORD_SUGGESTIONS", id: id(), prefix, limit,
    });
    return res.words;
  },

  async generatePreKeyBundle(): Promise<PreKeyBundleJS> {
    const res = await send<Extract<CryptoResponse, { type: "PREKEY_BUNDLE_RESULT" }>>({
      type: "GENERATE_PREKEY_BUNDLE", id: id(),
    });
    return res.bundle;
  },

  async x3dhInitiate(
    theirIdentityKey: Uint8Array,
    theirSignedPrekey: Uint8Array,
    theirSignedPrekeySig: Uint8Array,
    theirOneTimePrekey?: Uint8Array,
  ) {
    const res = await send<Extract<CryptoResponse, { type: "X3DH_INIT_RESULT" }>>({
      type: "X3DH_INITIATE", id: id(),
      theirIdentityKey, theirSignedPrekey, theirSignedPrekeySig, theirOneTimePrekey,
    });
    return { sessionId: res.sessionId, ephemeralPub: res.ephemeralPub, usedOneTimePrekey: res.usedOneTimePrekey };
  },

  async x3dhRespond(
    theirIdentityKey: Uint8Array,
    theirEphemeralKey: Uint8Array,
    usedOneTimePrekeyId?: number,
  ) {
    const res = await send<Extract<CryptoResponse, { type: "X3DH_RESPOND_RESULT" }>>({
      type: "X3DH_RESPOND", id: id(),
      theirIdentityKey, theirEphemeralKey, usedOneTimePrekeyId,
    });
    return res.sessionId;
  },

  async signalEncrypt(sessionId: string, plaintext: Uint8Array) {
    const res = await send<Extract<CryptoResponse, { type: "SIGNAL_ENCRYPT_RESULT" }>>({
      type: "SIGNAL_ENCRYPT", id: id(), sessionId, plaintext,
    });
    return { header: res.header, ciphertext: res.ciphertext };
  },

  async signalDecrypt(sessionId: string, header: Uint8Array, ciphertext: Uint8Array) {
    const res = await send<Extract<CryptoResponse, { type: "SIGNAL_DECRYPT_RESULT" }>>({
      type: "SIGNAL_DECRYPT", id: id(), sessionId, header, ciphertext,
    });
    return res.plaintext;
  },

  async exportSession(sessionId: string, exportKey: Uint8Array) {
    const res = await send<Extract<CryptoResponse, { type: "EXPORT_SESSION_RESULT" }>>({
      type: "EXPORT_SESSION", id: id(), sessionId, exportKey,
    });
    return res.data;
  },

  async importSession(encryptedData: Uint8Array, importKey: Uint8Array) {
    const res = await send<Extract<CryptoResponse, { type: "IMPORT_SESSION_RESULT" }>>({
      type: "IMPORT_SESSION", id: id(), encryptedData, importKey,
    });
    return res.sessionId;
  },

  async listSessions() {
    const res = await send<Extract<CryptoResponse, { type: "LIST_SESSIONS_RESULT" }>>({
      type: "LIST_SESSIONS", id: id(),
    });
    return res.sessionIds;
  },

  async deleteSession(sessionId: string) {
    const res = await send<Extract<CryptoResponse, { type: "DELETE_SESSION_RESULT" }>>({
      type: "DELETE_SESSION", id: id(), sessionId,
    });
    return res.deleted;
  },

  async zkpLoadProvingKey(pkBytes: Uint8Array) {
    await send({ type: "ZKP_LOAD_PK", id: id(), pkBytes });
  },

  async zkpGenerateProof(identitySecret: Uint8Array, epochId: bigint, counter: bigint, rateLimit: bigint) {
    const res = await send<Extract<CryptoResponse, { type: "ZKP_PROOF_RESULT" }>>({
      type: "ZKP_GENERATE_PROOF", id: id(), identitySecret, epochId, counter, rateLimit,
    });
    return { proofData: res.proofData, nullifier: res.nullifier };
  },

  async zkpComputeNullifier(identitySecret: Uint8Array, epochId: bigint) {
    const res = await send<Extract<CryptoResponse, { type: "ZKP_NULLIFIER_RESULT" }>>({
      type: "ZKP_COMPUTE_NULLIFIER", id: id(), identitySecret, epochId,
    });
    return res.nullifier;
  },

  async generateAvatar(fingerprint: string, size: number) {
    const res = await send<Extract<CryptoResponse, { type: "AVATAR_RESULT" }>>({
      type: "GENERATE_AVATAR", id: id(), fingerprint, size,
    });
    return res.rgba;
  },

  async deriveKeysSecure(seedBytes: Uint8Array) {
    const res = await send<Extract<CryptoResponse, { type: "DERIVE_KEYS_RESULT" }>>({
      type: "DERIVE_KEYS_SECURE", id: id(), seedBytes,
    });
    return { publicKey: res.publicKey, fingerprint: res.fingerprint };
  },

  async initSelfSession() {
    const res = await send<Extract<CryptoResponse, { type: "SELF_SESSION_RESULT" }>>({
      type: "INIT_SELF_SESSION", id: id(),
    });
    return res.sessionId;
  },

  async drainSkippedKeys(sessionId: string) {
    const res = await send<Extract<CryptoResponse, { type: "DRAIN_SKIPPED_RESULT" }>>({
      type: "DRAIN_SKIPPED", id: id(), sessionId,
    });
    return res.data;
  },

  async loadSkippedKeys(sessionId: string, data: Uint8Array) {
    await send<Extract<CryptoResponse, { type: "SKIPPED_LOADED" }>>({
      type: "LOAD_SKIPPED", id: id(), sessionId, data,
    });
  },

  async generateBotKeyPair() {
    const res = await send<Extract<CryptoResponse, { type: "BOT_KEYPAIR_RESULT" }>>({
      type: "GENERATE_BOT_KEYPAIR", id: id(),
    });
    return { publicKey: res.publicKey, secretKey: res.secretKey };
  },

  async srtpProtect(sessionKey: Uint8Array, packet: Uint8Array, ssrc: number) {
    const res = await send<Extract<CryptoResponse, { type: "SRTP_PROTECT_RESULT" }>>({
      type: "SRTP_PROTECT", id: id(), sessionKey, packet, ssrc,
    });
    return res.protected;
  },

  async srtpUnprotect(sessionKey: Uint8Array, packet: Uint8Array) {
    const res = await send<Extract<CryptoResponse, { type: "SRTP_UNPROTECT_RESULT" }>>({
      type: "SRTP_UNPROTECT", id: id(), sessionKey, packet,
    });
    return res.plaintext;
  },
};
