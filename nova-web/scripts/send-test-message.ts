import { sha256 } from "@noble/hashes/sha256";
import { sha512 } from "@noble/hashes/sha512";
import * as ed from "@noble/ed25519";
import { xchacha20poly1305 } from "@noble/ciphers/chacha";
import { randomBytes } from "@noble/ciphers/webcrypto";
import { bytesToHex } from "@noble/hashes/utils";

ed.etc.sha512Sync = (...msgs: Uint8Array[]) => sha512(ed.etc.concatBytes(...msgs));

const API_URL = process.env.API_URL ?? "https://koto.run";
const RECIPIENT_FP = "3f8a62c96ef19f27cc57c7edee400aa020f0d6866b19f932d615c08c0b6ffab4";

function b64(data: Uint8Array): string {
  return Buffer.from(data).toString("base64");
}

function solvePoW(nonce: Uint8Array, difficulty: number): number {
  const buf = new Uint8Array(nonce.length + 8);
  buf.set(nonce, 0);
  const view = new DataView(buf.buffer);
  for (let counter = 0; counter < 0x7fffffff; counter++) {
    view.setUint32(nonce.length, 0, false);
    view.setUint32(nonce.length + 4, counter, false);
    const hash = sha256(buf);
    let zeros = 0;
    for (const b of hash) {
      if (b === 0) { zeros += 8; continue; }
      zeros += Math.clz32(b) - 24;
      break;
    }
    if (zeros >= difficulty) return counter;
  }
  throw new Error("PoW failed");
}

function computeChatId(fpA: string, fpB: string): string {
  const sorted = [fpA, fpB].sort();
  const data = new TextEncoder().encode(sorted.join(""));
  return bytesToHex(sha256(data));
}

async function post<T>(path: string, body: unknown, token?: string): Promise<T> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(`${API_URL}${path}`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`POST ${path}: ${res.status} ${text}`);
  }
  return res.json() as Promise<T>;
}

async function main() {
  console.log(`Target: ${API_URL}`);
  console.log(`Recipient: ${RECIPIENT_FP}\n`);

  // 1. Generate random Ed25519 keypair
  const secretKey = randomBytes(32);
  const publicKey = ed.getPublicKey(secretKey);
  const fingerprint = bytesToHex(sha256(publicKey));
  console.log(`[1/6] Generated keypair`);
  console.log(`  fingerprint: ${fingerprint}`);

  // 2. Solve PoW
  const powNonce = randomBytes(32);
  const counter = solvePoW(powNonce, 20);
  console.log(`[2/6] PoW solved (counter=${counter})`);

  // 3. Register
  const signedPreKey = randomBytes(32);
  const preKeySig = ed.sign(signedPreKey, secretKey);

  const regResult = await post<{
    tokens: { accessToken: string; refreshToken: string; expiresAt: number };
    userId: string;
  }>("/v1/auth/register", {
    keyBundle: {
      identityKey: b64(publicKey),
      signedPreKey: { key: b64(signedPreKey), signature: b64(preKeySig), keyId: 1 },
      oneTimePreKeys: [],
    },
    proofOfWork: {
      algorithm: "sha256",
      nonce: b64(powNonce),
      counter,
      difficulty: 20,
    },
    device: {
      deviceId: `test-${fingerprint.slice(0, 8)}`,
      deviceName: "CLI Test Script",
    },
  });

  const token = regResult.tokens.accessToken;
  console.log(`[3/6] Registered: userId=${regResult.userId}`);
  console.log(`  token: ${token.slice(0, 40)}...`);

  // 4. Compute chatId
  const chatId = computeChatId(fingerprint, RECIPIENT_FP);
  console.log(`[4/6] chatId: ${chatId}`);

  // 5. Build sealed envelope (plaintext — no encryption for test)
  const message = JSON.stringify({
    id: crypto.randomUUID(),
    chatId,
    content: `Привет из тестового скрипта! (${new Date().toLocaleTimeString()})`,
    timestamp: Date.now(),
    senderFingerprint: fingerprint,
  });
  const msgBytes = new TextEncoder().encode(message);
  const envelopeB64 = b64(msgBytes);
  console.log(`[5/6] Envelope built (${msgBytes.length} bytes)`);

  // 6. Send message
  const sendResult = await post<{ chatId: string; messageId: string; timestamp: number }>(
    "/v1/chat/send",
    {
      chatId,
      recipientFingerprint: RECIPIENT_FP,
      sealedSenderEnvelope: envelopeB64,
      contentType: 1,
      ttlSeconds: 0,
    },
    token,
  );

  console.log(`[6/6] Message sent!`);
  console.log(`  messageId: ${sendResult.messageId}`);
  console.log(`  timestamp: ${sendResult.timestamp}`);
  console.log(`\n=== TEST PASSED ===`);
}

main().catch((err) => {
  console.error("FAIL:", err.message);
  process.exit(1);
});
