import { sha256 } from "@noble/hashes/sha256";
import { sha512 } from "@noble/hashes/sha512";
import { pbkdf2 } from "@noble/hashes/pbkdf2";
import { hkdf } from "@noble/hashes/hkdf";
import { hmac } from "@noble/hashes/hmac";
import * as ed from "@noble/ed25519";
import { xchacha20poly1305 } from "@noble/ciphers/chacha";
import { randomBytes } from "@noble/ciphers/webcrypto";
import { x25519, edwardsToMontgomeryPub, edwardsToMontgomeryPriv } from "@noble/curves/ed25519";
import { bytesToHex } from "@noble/hashes/utils";

ed.etc.sha512Sync = (...msgs: Uint8Array[]) => sha512(ed.etc.concatBytes(...msgs));

const ENCODER = new TextEncoder();
const DECODER = new TextDecoder();

export interface TestIdentity {
  seedPhrase: string;
  publicKey: Uint8Array;
  secretKey: Uint8Array;
  fingerprint: string;
}

export interface PreKeyBundle {
  identityKey: string;
  signedPreKey: { key: string; signature: string; keyId: number };
  oneTimePreKeys: string[];
}

export interface X3dhKeys {
  identityX25519Secret: Uint8Array;
  identityX25519Public: Uint8Array;
}

export interface X3dhResult {
  sharedSecret: Uint8Array;
  ephemeralPub: Uint8Array;
}

const WORDS_24 = [
  "abandon", "ability", "able", "about", "above", "absent",
  "absorb", "abstract", "absurd", "abuse", "access", "accident",
  "account", "accuse", "achieve", "acid", "acoustic", "acquire",
  "across", "act", "action", "actor", "actress", "actual",
];

export function generateIdentity(): TestIdentity {
  const seedPhrase = WORDS_24.join(" ");
  const seed = pbkdf2(sha256, ENCODER.encode(seedPhrase), ENCODER.encode("mnemonic"), { c: 2048, dkLen: 32 });
  const publicKey = ed.getPublicKey(seed);
  const fingerprint = bytesToHex(sha256(publicKey));
  return { seedPhrase, publicKey, secretKey: seed, fingerprint };
}

export function generateRandomIdentity(): TestIdentity {
  const secretKey = randomBytes(32);
  const publicKey = ed.getPublicKey(secretKey);
  const fingerprint = bytesToHex(sha256(publicKey));
  return { seedPhrase: "", publicKey, secretKey, fingerprint };
}

export function signChallenge(secretKey: Uint8Array, nonce: Uint8Array): Uint8Array {
  return ed.sign(nonce, secretKey);
}

export function b64Encode(data: Uint8Array): string {
  return Buffer.from(data).toString("base64");
}

export function b64Decode(str: string): Uint8Array {
  return new Uint8Array(Buffer.from(str, "base64"));
}

export function solvePoW(nonce: Uint8Array, difficulty: number): number {
  const buf = new Uint8Array(nonce.length + 8);
  buf.set(nonce, 0);
  const view = new DataView(buf.buffer);

  for (let counter = 0; counter < 0x7fffffff; counter++) {
    view.setUint32(nonce.length, 0, false);
    view.setUint32(nonce.length + 4, counter, false);
    const hash = sha256(buf);
    if (countLeadingZeros(hash) >= difficulty) return counter;
  }
  throw new Error("PoW: max iterations exceeded");
}

function countLeadingZeros(data: Uint8Array): number {
  let total = 0;
  for (const b of data) {
    if (b === 0) { total += 8; continue; }
    total += Math.clz32(b) - 24;
    break;
  }
  return total;
}

export function generatePreKeyBundle(identity: TestIdentity): PreKeyBundle {
  const spkSecret = randomBytes(32);
  const spkPublic = x25519.getPublicKey(spkSecret);
  const spkSig = ed.sign(spkPublic, identity.secretKey);

  const otpKeys: string[] = [];
  for (let i = 0; i < 3; i++) {
    const otpSecret = randomBytes(32);
    const otpPublic = x25519.getPublicKey(otpSecret);
    otpKeys.push(b64Encode(otpPublic));
  }

  return {
    identityKey: b64Encode(identity.publicKey),
    signedPreKey: {
      key: b64Encode(spkPublic),
      signature: b64Encode(spkSig),
      keyId: 1,
    },
    oneTimePreKeys: otpKeys,
  };
}

export function edToX25519Private(edSecret: Uint8Array): Uint8Array {
  return edwardsToMontgomeryPriv(edSecret);
}

export function edToX25519Public(edPub: Uint8Array): Uint8Array {
  return edwardsToMontgomeryPub(edPub);
}

export function performX3DH(
  ourIdentity: TestIdentity,
  theirIdentityPub: Uint8Array,
  theirSignedPreKey: Uint8Array,
  theirOneTimePreKey?: Uint8Array,
): X3dhResult {
  const ourIdX = edToX25519Private(ourIdentity.secretKey);
  const theirIdX = edToX25519Public(theirIdentityPub);

  const ephSecret = randomBytes(32);
  const ephPub = x25519.getPublicKey(ephSecret);

  const dh1 = x25519.getSharedSecret(ourIdX, theirSignedPreKey);
  const dh2 = x25519.getSharedSecret(ephSecret, theirIdX);
  const dh3 = x25519.getSharedSecret(ephSecret, theirSignedPreKey);

  const pad = new Uint8Array(32).fill(0xff);
  let ikm: Uint8Array;
  if (theirOneTimePreKey) {
    const dh4 = x25519.getSharedSecret(ephSecret, theirOneTimePreKey);
    ikm = concat(pad, dh1, dh2, dh3, dh4);
  } else {
    ikm = concat(pad, dh1, dh2, dh3);
  }

  const sharedSecret = hkdf(sha256, ikm, new Uint8Array(0), ENCODER.encode("NovaX3DH"), 32);
  return { sharedSecret, ephemeralPub: ephPub };
}

export function encryptMessage(sharedKey: Uint8Array, plaintext: string): Uint8Array {
  const nonce = randomBytes(24);
  const data = ENCODER.encode(plaintext);
  const cipher = xchacha20poly1305(sharedKey, nonce);
  const ct = cipher.encrypt(data);
  return concat(nonce, ct);
}

export function decryptMessage(sharedKey: Uint8Array, envelope: Uint8Array): string {
  const nonce = envelope.slice(0, 24);
  const ct = envelope.slice(24);
  const cipher = xchacha20poly1305(sharedKey, nonce);
  const pt = cipher.decrypt(ct);
  return DECODER.decode(pt);
}

export function deriveChainKey(rootKey: Uint8Array, input: Uint8Array): { newRoot: Uint8Array; chainKey: Uint8Array } {
  const derived = hkdf(sha256, input, rootKey, ENCODER.encode("NovaRatchet"), 64);
  return {
    newRoot: derived.slice(0, 32),
    chainKey: derived.slice(32, 64),
  };
}

export function deriveMessageKey(chainKey: Uint8Array): { messageKey: Uint8Array; nextChain: Uint8Array } {
  const msgKey = hmac(sha256, chainKey, new Uint8Array([0x01]));
  const nextChain = hmac(sha256, chainKey, new Uint8Array([0x02]));
  return { messageKey: msgKey, nextChain };
}

export function computeChatId(userA: string, userB: string): string {
  const sorted = [userA, userB].sort();
  const data = ENCODER.encode(sorted.join(""));
  return bytesToHex(sha256(data));
}

function concat(...arrays: Uint8Array[]): Uint8Array {
  const len = arrays.reduce((s, a) => s + a.length, 0);
  const out = new Uint8Array(len);
  let off = 0;
  for (const a of arrays) {
    out.set(a, off);
    off += a.length;
  }
  return out;
}
