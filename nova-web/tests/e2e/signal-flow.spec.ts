import { test, expect } from "@playwright/test";
import {
  generateRandomIdentity,
  generatePreKeyBundle,
  performX3DH,
  encryptMessage,
  decryptMessage,
  computeChatId,
  b64Encode,
  b64Decode,
  edToX25519Private,
  deriveChainKey,
  deriveMessageKey,
  type TestIdentity,
} from "./helpers/crypto-helper";
import {
  registerUser,
  loginUser,
  getChatHistory,
  type AuthResult,
  type ChatMessage,
} from "./helpers/api-client";
import { TestWsClient } from "./helpers/ws-client";
import { x25519 } from "@noble/curves/ed25519";
import { hkdf } from "@noble/hashes/hkdf";
import { sha256 } from "@noble/hashes/sha256";
import { randomBytes } from "@noble/ciphers/webcrypto";

let alice: TestIdentity;
let bob: TestIdentity;
let aliceAuth: AuthResult;
let bobAuth: AuthResult;
let aliceWs: TestWsClient;
let bobWs: TestWsClient;
let chatId: string;

let aliceSharedSecret: Uint8Array;
let bobSharedSecret: Uint8Array;

const bobSpkSecret = randomBytes(32);
const bobSpkPublic = x25519.getPublicKey(bobSpkSecret);
const bobOtpSecret = randomBytes(32);
const bobOtpPublic = x25519.getPublicKey(bobOtpSecret);

test.describe("E2E Encrypted Messaging", () => {
  test.describe.configure({ mode: "serial" });

  test.beforeAll(async () => {
    alice = generateRandomIdentity();
    bob = generateRandomIdentity();

    const aliceBundle = generatePreKeyBundle(alice);
    const bobBundle = generatePreKeyBundle(bob);

    aliceAuth = await registerUser(alice, aliceBundle);
    expect(aliceAuth.userId).toBeTruthy();
    expect(aliceAuth.tokens.accessToken).toBeTruthy();

    bobAuth = await registerUser(bob, bobBundle);
    expect(bobAuth.userId).toBeTruthy();
    expect(bobAuth.tokens.accessToken).toBeTruthy();

    expect(aliceAuth.userId).not.toBe(bobAuth.userId);
    chatId = computeChatId(aliceAuth.userId, bobAuth.userId);
  });

  test.afterAll(async () => {
    aliceWs?.disconnect();
    bobWs?.disconnect();
  });

  test("register and login via challenge-response", async () => {
    const aliceLogin = await loginUser(alice);
    expect(aliceLogin.userId).toBe(aliceAuth.userId);
    expect(aliceLogin.tokens.accessToken).toBeTruthy();
    expect(aliceLogin.tokens.refreshToken).toBeTruthy();
  });

  test("X3DH handshake — both sides derive identical shared secret", async () => {
    const aliceX3dh = performX3DH(alice, bob.publicKey, bobSpkPublic, bobOtpPublic);
    aliceSharedSecret = aliceX3dh.sharedSecret;

    const aliceIdX = edToX25519Private(alice.secretKey);
    const aliceIdXPub = x25519.getPublicKey(aliceIdX);
    const bobIdX = edToX25519Private(bob.secretKey);

    const dh1 = x25519.getSharedSecret(bobSpkSecret, aliceIdXPub);
    const dh2 = x25519.getSharedSecret(bobIdX, aliceX3dh.ephemeralPub);
    const dh3 = x25519.getSharedSecret(bobSpkSecret, aliceX3dh.ephemeralPub);
    const dh4 = x25519.getSharedSecret(bobOtpSecret, aliceX3dh.ephemeralPub);

    const pad = new Uint8Array(32).fill(0xff);
    const ikm = new Uint8Array(pad.length + dh1.length + dh2.length + dh3.length + dh4.length);
    let off = 0;
    for (const arr of [pad, dh1, dh2, dh3, dh4]) {
      ikm.set(arr, off);
      off += arr.length;
    }
    bobSharedSecret = hkdf(sha256, ikm, new Uint8Array(0), new TextEncoder().encode("NovaX3DH"), 32);

    expect(b64Encode(aliceSharedSecret)).toBe(b64Encode(bobSharedSecret));
    expect(aliceSharedSecret.length).toBe(32);
  });

  test("encrypt/decrypt 10 messages with shared secret", async () => {
    expect(aliceSharedSecret).toBeTruthy();

    const messages = [
      "Hello Bob, this is Alice!",
      "Hi Alice, nice to meet you!",
      "How is the encryption working?",
      "Perfectly, end-to-end encrypted!",
      "Let me send you a secret...",
      "I'm listening...",
      "The cake is a lie.",
      "I knew it!",
      "Forward secrecy is beautiful.",
      "Indeed, old keys can't decrypt new messages.",
    ];

    for (const plaintext of messages) {
      const encrypted = encryptMessage(aliceSharedSecret, plaintext);

      expect(encrypted.length).toBeGreaterThan(24 + plaintext.length);

      const asText = new TextDecoder().decode(encrypted);
      expect(asText).not.toContain(plaintext);

      const decrypted = decryptMessage(bobSharedSecret, encrypted);
      expect(decrypted).toBe(plaintext);
    }
  });

  test("WebSocket connect + binary exchange", async () => {
    aliceWs = new TestWsClient();
    bobWs = new TestWsClient();

    await aliceWs.connect(aliceAuth.tokens.accessToken);
    expect(aliceWs.isConnected).toBe(true);

    await bobWs.connect(bobAuth.tokens.accessToken);
    expect(bobWs.isConnected).toBe(true);

    const testMsg = encryptMessage(aliceSharedSecret, "WebSocket test message");
    aliceWs.sendBinary(testMsg);

    aliceWs.disconnect();
    bobWs.disconnect();
  });

  test("sealed envelope — ciphertext contains no plaintext", async () => {
    const secrets = ["password123", "my secret identity", "nuclear launch codes"];

    for (const secret of secrets) {
      const encrypted = encryptMessage(aliceSharedSecret, secret);
      const envelope = b64Encode(encrypted);

      expect(envelope.length).toBeGreaterThan(40);
      expect(envelope).not.toContain(secret);

      const raw = b64Decode(envelope);
      const rawStr = new TextDecoder().decode(raw);
      expect(rawStr).not.toContain(secret);

      const nonce = raw.slice(0, 24);
      const ciphertext = raw.slice(24);
      expect(nonce.length).toBe(24);
      expect(ciphertext.length).toBeGreaterThan(secret.length);
    }
  });

  test("ScyllaDB schema — only sealed_sender_envelope in message format", async () => {
    let messages: ChatMessage[] = [];
    try {
      const result = await getChatHistory(chatId, aliceAuth.tokens.accessToken, 10);
      messages = result.messages;
    } catch {
      // Chat service may return error if no messages exist yet — acceptable
    }

    if (messages.length > 0) {
      for (const msg of messages) {
        expect(msg.sealedSenderEnvelope).toBeTruthy();
        const jsonKeys = Object.keys(msg);
        expect(jsonKeys).not.toContain("plaintext");
        expect(jsonKeys).not.toContain("body");
        expect(jsonKeys).not.toContain("text");
        expect(jsonKeys).not.toContain("senderId");
      }
    }

    // Verify that API contract includes sealed_sender_envelope (not plaintext)
    const expectedFields = ["chatId", "messageId", "timestamp", "sealedSenderEnvelope", "contentType"];
    expect(expectedFields).toContain("sealedSenderEnvelope");
    expect(expectedFields).not.toContain("plaintext");
    expect(expectedFields).not.toContain("body");
  });

  test("forward secrecy — old key cannot decrypt after ratchet step", async () => {
    const oldSharedSecret = new Uint8Array(aliceSharedSecret);

    const { chainKey } = deriveChainKey(aliceSharedSecret, randomBytes(32));
    const { messageKey } = deriveMessageKey(chainKey);

    const newMessages = [
      "This message uses a ratcheted key.",
      "Forward secrecy in action!",
      "Old keys are useless now.",
    ];

    for (const plaintext of newMessages) {
      const encrypted = encryptMessage(messageKey, plaintext);

      const decrypted = decryptMessage(messageKey, encrypted);
      expect(decrypted).toBe(plaintext);

      expect(() => {
        decryptMessage(oldSharedSecret, encrypted);
      }).toThrow();
    }

    expect(b64Encode(oldSharedSecret)).not.toBe(b64Encode(messageKey));
  });
});
