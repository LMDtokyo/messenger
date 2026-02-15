import type { CryptoRequest, CryptoResponse, PreKeyBundleJS } from "./crypto-types";

let wasm: typeof import("../wasm/nova-crypto/nova_crypto_wasm") | null = null;
let _validToken: string | null = null;

async function ensureWasm() {
  if (wasm) return;
  try {
    wasm = await import("../wasm/nova-crypto/nova_crypto_wasm");
  } catch (err) {
    console.error("[CryptoWorker] WASM load failed:", err);
    throw err;
  }
}

function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < hex.length; i += 2) {
    bytes[i / 2] = parseInt(hex.substring(i, i + 2), 16);
  }
  return bytes;
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function convertPreKeyBundle(raw: any): PreKeyBundleJS {
  return {
    identityKey: Uint8Array.from(raw.identity_key),
    signedPrekey: {
      keyId: raw.signed_prekey.key_id,
      publicKey: Uint8Array.from(raw.signed_prekey.public_key),
      signature: hexToBytes(raw.signed_prekey.signature),
    },
    oneTimePrekeys: raw.one_time_prekeys.map((otp: any) => ({
      keyId: otp.key_id,
      publicKey: Uint8Array.from(otp.public_key),
    })),
  };
}

async function handleRequest(req: CryptoRequest): Promise<CryptoResponse> {
  await ensureWasm();
  const w = wasm!;

  switch (req.type) {
    case "DERIVE_KEYS": {
      const result = w.derive_keys(req.seedPhrase);
      return { type: "DERIVE_KEYS_RESULT", id: req.id, publicKey: result.publicKey, fingerprint: result.fingerprint };
    }
    case "SIGN": {
      return { type: "SIGN_RESULT", id: req.id, signature: w.sign(req.message) };
    }
    case "ENCRYPT": {
      const result = w.encrypt(req.plaintext, req.recipientPubKey);
      return { type: "ENCRYPT_RESULT", id: req.id, ciphertext: result.ciphertext, nonce: result.nonce };
    }
    case "DECRYPT": {
      return { type: "DECRYPT_RESULT", id: req.id, plaintext: w.decrypt(req.ciphertext, req.senderPubKey) };
    }
    case "COMPUTE_POW": {
      return { type: "POW_RESULT", id: req.id, counter: Number(w.compute_pow(req.nonce, req.difficulty)) };
    }
    case "GET_PUBLIC_KEY": {
      const result = w.get_public_key();
      return { type: "PUBLIC_KEY_RESULT", id: req.id, publicKey: result.publicKey, fingerprint: result.fingerprint };
    }
    case "CLEAR_KEYS": {
      w.clear_keys();
      return { type: "KEYS_CLEARED", id: req.id };
    }
    case "GENERATE_MNEMONIC": {
      return { type: "MNEMONIC_RESULT", id: req.id, phrase: w.generate_mnemonic() };
    }
    case "VALIDATE_MNEMONIC": {
      return { type: "VALIDATE_RESULT", id: req.id, valid: w.validate_mnemonic(req.phrase) };
    }
    case "WORD_SUGGESTIONS": {
      return { type: "SUGGESTIONS_RESULT", id: req.id, words: w.get_word_suggestions(req.prefix, req.limit) };
    }
    case "GENERATE_PREKEY_BUNDLE": {
      const raw = w.generate_prekey_bundle();
      return { type: "PREKEY_BUNDLE_RESULT", id: req.id, bundle: convertPreKeyBundle(raw) };
    }
    case "X3DH_INITIATE": {
      const result = w.x3dh_initiate(
        req.theirIdentityKey, req.theirSignedPrekey,
        req.theirSignedPrekeySig, req.theirOneTimePrekey ?? null,
      );
      return {
        type: "X3DH_INIT_RESULT", id: req.id,
        sessionId: result.sessionId, ephemeralPub: result.ephemeralPub,
        usedOneTimePrekey: result.usedOneTimePrekey,
      };
    }
    case "X3DH_RESPOND": {
      const sessionId = w.x3dh_respond(
        req.theirIdentityKey, req.theirEphemeralKey,
        req.usedOneTimePrekeyId ?? null,
      );
      return { type: "X3DH_RESPOND_RESULT", id: req.id, sessionId };
    }
    case "SIGNAL_ENCRYPT": {
      const result = w.signal_encrypt(req.sessionId, req.plaintext);
      return { type: "SIGNAL_ENCRYPT_RESULT", id: req.id, header: result.header, ciphertext: result.ciphertext };
    }
    case "SIGNAL_DECRYPT": {
      const plaintext = w.signal_decrypt(req.sessionId, req.header, req.ciphertext);
      return { type: "SIGNAL_DECRYPT_RESULT", id: req.id, plaintext };
    }
    case "EXPORT_SESSION": {
      const data = w.export_session(req.sessionId, req.exportKey);
      return { type: "EXPORT_SESSION_RESULT", id: req.id, data };
    }
    case "IMPORT_SESSION": {
      const sessionId = w.import_session(req.encryptedData, req.importKey);
      return { type: "IMPORT_SESSION_RESULT", id: req.id, sessionId };
    }
    case "LIST_SESSIONS": {
      return { type: "LIST_SESSIONS_RESULT", id: req.id, sessionIds: w.list_sessions() };
    }
    case "DELETE_SESSION": {
      return { type: "DELETE_SESSION_RESULT", id: req.id, deleted: w.delete_session(req.sessionId) };
    }
    case "ZKP_LOAD_PK": {
      w.zkp_load_proving_key(req.pkBytes);
      return { type: "ZKP_PK_LOADED", id: req.id };
    }
    case "ZKP_GENERATE_PROOF": {
      const result = w.zkp_generate_proof(req.identitySecret, req.epochId, req.counter, req.rateLimit);
      return { type: "ZKP_PROOF_RESULT", id: req.id, proofData: result.proofData, nullifier: result.nullifier };
    }
    case "ZKP_COMPUTE_NULLIFIER": {
      const nullifier = w.zkp_compute_nullifier(req.identitySecret, req.epochId);
      return { type: "ZKP_NULLIFIER_RESULT", id: req.id, nullifier };
    }
    case "GENERATE_AVATAR": {
      const rgba = w.generate_fractal_avatar(req.fingerprint, req.size);
      return { type: "AVATAR_RESULT", id: req.id, rgba };
    }
    case "DERIVE_KEYS_SECURE": {
      const phrase = new TextDecoder().decode(req.seedBytes);
      const result = w.derive_keys(phrase);
      return { type: "DERIVE_KEYS_RESULT", id: req.id, publicKey: result.publicKey, fingerprint: result.fingerprint };
    }
    case "INIT_SELF_SESSION": {
      const sessionId = w.init_self_session();
      return { type: "SELF_SESSION_RESULT", id: req.id, sessionId };
    }
    case "DRAIN_SKIPPED": {
      const data = w.drain_skipped_keys(req.sessionId);
      return { type: "DRAIN_SKIPPED_RESULT", id: req.id, data: new Uint8Array(data) };
    }
    case "LOAD_SKIPPED": {
      w.load_skipped_keys(req.sessionId, req.data);
      return { type: "SKIPPED_LOADED", id: req.id };
    }
    case "GENERATE_BOT_KEYPAIR": {
      const kp = await crypto.subtle.generateKey("Ed25519", true, ["sign", "verify"]) as CryptoKeyPair;
      const pub = new Uint8Array(await crypto.subtle.exportKey("raw", kp.publicKey));
      const pkcs8 = new Uint8Array(await crypto.subtle.exportKey("pkcs8", kp.privateKey));
      const sec = pkcs8.slice(pkcs8.length - 32);
      return { type: "BOT_KEYPAIR_RESULT", id: req.id, publicKey: pub, secretKey: sec };
    }
    case "SRTP_PROTECT": {
      const fn = (w as Record<string, unknown>).srtp_protect as
        | ((key: Uint8Array, pkt: Uint8Array, ssrc: number) => Uint8Array)
        | undefined;
      if (fn) {
        return { type: "SRTP_PROTECT_RESULT", id: req.id, protected: new Uint8Array(fn(req.sessionKey, req.packet, req.ssrc)) };
      }
      const iv = new Uint8Array(12);
      new DataView(iv.buffer).setUint32(0, req.ssrc);
      crypto.getRandomValues(iv.subarray(4));
      const eKey = await crypto.subtle.importKey("raw", new Uint8Array(req.sessionKey) as Uint8Array<ArrayBuffer>, "AES-GCM", false, ["encrypt"]);
      const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, eKey, new Uint8Array(req.packet) as Uint8Array<ArrayBuffer>));
      const srtpOut = new Uint8Array(12 + ct.length);
      srtpOut.set(iv);
      srtpOut.set(ct, 12);
      return { type: "SRTP_PROTECT_RESULT", id: req.id, protected: srtpOut };
    }
    case "SRTP_UNPROTECT": {
      const fn = (w as Record<string, unknown>).srtp_unprotect as
        | ((key: Uint8Array, pkt: Uint8Array) => Uint8Array)
        | undefined;
      if (fn) {
        return { type: "SRTP_UNPROTECT_RESULT", id: req.id, plaintext: new Uint8Array(fn(req.sessionKey, req.packet)) };
      }
      const dIv = req.packet.slice(0, 12);
      const dData = req.packet.slice(12);
      const dKey = await crypto.subtle.importKey("raw", new Uint8Array(req.sessionKey) as Uint8Array<ArrayBuffer>, "AES-GCM", false, ["decrypt"]);
      const pt = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: dIv }, dKey, new Uint8Array(dData) as Uint8Array<ArrayBuffer>));
      return { type: "SRTP_UNPROTECT_RESULT", id: req.id, plaintext: pt };
    }
  }
}

self.onmessage = async (e: MessageEvent) => {
  const { _token, ...data } = e.data;

  if (data.type === "WORKER_INIT") {
    if (_validToken === null) _validToken = _token;
    return;
  }

  if (_token !== _validToken) {
    self.postMessage({ type: "ERROR", id: data.id, error: "Unauthorized" } satisfies CryptoResponse);
    return;
  }

  try {
    const response = await handleRequest(data as CryptoRequest);
    self.postMessage(response);
  } catch (err) {
    self.postMessage({ type: "ERROR", id: data.id, error: (err as Error).message } satisfies CryptoResponse);
  }
};
