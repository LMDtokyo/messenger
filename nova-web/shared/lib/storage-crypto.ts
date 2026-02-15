"use client";

const IV_LENGTH = 12;
const encoder = new TextEncoder();

function buf(data: Uint8Array): ArrayBuffer {
  return (data.buffer as ArrayBuffer).slice(data.byteOffset, data.byteOffset + data.byteLength);
}

export async function deriveStorageKey(identityPubKey: Uint8Array): Promise<CryptoKey> {
  const hkdfKey = await crypto.subtle.importKey("raw", buf(identityPubKey), "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    {
      name: "HKDF",
      salt: buf(encoder.encode("nova-storage-v1")),
      info: buf(encoder.encode("indexeddb-aes-key")),
      hash: "SHA-256",
    },
    hkdfKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function encryptBlob(key: CryptoKey, data: ArrayBuffer): Promise<Uint8Array> {
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, data),
  );
  const result = new Uint8Array(IV_LENGTH + ciphertext.byteLength);
  result.set(iv, 0);
  result.set(ciphertext, IV_LENGTH);
  return result;
}

export async function decryptBlob(key: CryptoKey, data: Uint8Array): Promise<ArrayBuffer> {
  const iv = data.slice(0, IV_LENGTH);
  const ciphertext = data.slice(IV_LENGTH);
  return crypto.subtle.decrypt({ name: "AES-GCM", iv: buf(iv) }, key, buf(ciphertext));
}

const decoder = new TextDecoder();
const ENC_PREFIX = "enc:";

export async function encryptField(key: CryptoKey, plaintext: string): Promise<string> {
  if (!plaintext) return plaintext;
  if (plaintext.startsWith(ENC_PREFIX)) return plaintext;
  const data = encoder.encode(plaintext);
  const encrypted = await encryptBlob(key, buf(data));
  let binary = "";
  for (const b of encrypted) binary += String.fromCharCode(b);
  return ENC_PREFIX + btoa(binary);
}

export async function decryptField(key: CryptoKey, stored: string): Promise<string> {
  if (!stored || !stored.startsWith(ENC_PREFIX)) return stored;
  const b64 = stored.slice(ENC_PREFIX.length);
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const decrypted = await decryptBlob(key, bytes);
  const result = decoder.decode(decrypted);
  if (result.startsWith(ENC_PREFIX)) {
    try {
      return await decryptField(key, result);
    } catch {
      return result;
    }
  }
  return result;
}
