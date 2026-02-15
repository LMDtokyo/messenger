const MAGIC = new Uint8Array([0x4e, 0x4f, 0x56, 0x41]); // "NOVA"
const FORMAT_VERSION = 1;
const IV_LENGTH = 12;
const HEADER_LENGTH = MAGIC.length + 1 + IV_LENGTH + 4; // magic + version + iv + plaintext-length

const encoder = new TextEncoder();

function buf(data: Uint8Array): ArrayBuffer {
  return (data.buffer as ArrayBuffer).slice(data.byteOffset, data.byteOffset + data.byteLength);
}

export async function deriveBackupKey(seedBytes: Uint8Array): Promise<CryptoKey> {
  const pbkdfKey = await crypto.subtle.importKey("raw", buf(seedBytes), "PBKDF2", false, ["deriveBits"]);
  const rawBits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt: buf(encoder.encode("mnemonic")), iterations: 2048, hash: "SHA-256" },
    pbkdfKey,
    256,
  );
  const hkdfKey = await crypto.subtle.importKey("raw", rawBits, "HKDF", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "HKDF", salt: buf(encoder.encode("nova-backup-v1")), info: buf(encoder.encode("backup-encryption-key")), hash: "SHA-256" },
    hkdfKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

async function compress(data: Uint8Array): Promise<Uint8Array> {
  const cs = new CompressionStream("gzip");
  const writer = cs.writable.getWriter();
  writer.write(buf(data));
  writer.close();
  return new Uint8Array(await new Response(cs.readable).arrayBuffer());
}

async function decompress(data: Uint8Array): Promise<Uint8Array> {
  const ds = new DecompressionStream("gzip");
  const writer = ds.writable.getWriter();
  writer.write(buf(data));
  writer.close();
  return new Uint8Array(await new Response(ds.readable).arrayBuffer());
}

export async function encryptBackup(key: CryptoKey, json: string): Promise<Uint8Array> {
  const plaintext = encoder.encode(json);
  const compressed = await compress(plaintext);
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const ciphertext = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, buf(compressed)),
  );

  const sizeLE = new Uint8Array(4);
  new DataView(sizeLE.buffer).setUint32(0, compressed.byteLength, true);

  const blob = new Uint8Array(HEADER_LENGTH + ciphertext.byteLength);
  blob.set(MAGIC, 0);
  blob[MAGIC.length] = FORMAT_VERSION;
  blob.set(iv, MAGIC.length + 1);
  blob.set(sizeLE, MAGIC.length + 1 + IV_LENGTH);
  blob.set(ciphertext, HEADER_LENGTH);
  return blob;
}

export async function decryptBackup(key: CryptoKey, blob: Uint8Array): Promise<string> {
  if (blob.byteLength < HEADER_LENGTH) throw new Error("Backup file too small");

  for (let i = 0; i < MAGIC.length; i++) {
    if (blob[i] !== MAGIC[i]) throw new Error("Invalid backup file (bad magic)");
  }
  const version = blob[MAGIC.length];
  if (version !== FORMAT_VERSION) throw new Error(`Unsupported backup version: ${version}`);

  const iv = blob.slice(MAGIC.length + 1, MAGIC.length + 1 + IV_LENGTH);
  const ciphertext = blob.slice(HEADER_LENGTH);

  const compressed = new Uint8Array(
    await crypto.subtle.decrypt({ name: "AES-GCM", iv: buf(iv) }, key, buf(ciphertext)),
  );
  const plaintext = await decompress(compressed);
  return new TextDecoder().decode(plaintext);
}

export async function computeChecksum(data: Uint8Array): Promise<string> {
  const hash = await crypto.subtle.digest("SHA-256", buf(data));
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}
