import type { TestIdentity, PreKeyBundle } from "./crypto-helper";
import { b64Encode, solvePoW, signChallenge } from "./crypto-helper";

const API_URL = process.env.TEST_API_URL ?? "http://localhost:8080";

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

export interface AuthResult {
  tokens: TokenPair;
  userId: string;
}

export interface ChatMessage {
  chatId: string;
  messageId: string;
  timestamp: number;
  sealedSenderEnvelope: string;
  contentType: number;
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

async function get<T>(path: string, token?: string): Promise<T> {
  const headers: Record<string, string> = {};
  if (token) headers["Authorization"] = `Bearer ${token}`;

  const res = await fetch(`${API_URL}${path}`, { headers });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`GET ${path}: ${res.status} ${text}`);
  }
  return res.json() as Promise<T>;
}

export async function registerUser(
  identity: TestIdentity,
  bundle: PreKeyBundle,
  difficulty = 20,
): Promise<AuthResult> {
  const powNonce = crypto.getRandomValues(new Uint8Array(32));
  const counter = solvePoW(powNonce, difficulty);

  return post<AuthResult>("/v1/auth/register", {
    keyBundle: bundle,
    proofOfWork: {
      algorithm: "sha256",
      nonce: b64Encode(powNonce),
      counter,
      difficulty,
    },
    device: {
      deviceId: `e2e-${identity.fingerprint.slice(0, 8)}`,
      deviceName: "E2E Test Device",
    },
  });
}

export async function loginUser(identity: TestIdentity): Promise<AuthResult> {
  const { nonce } = await post<{ nonce: string; expiresAt: number }>(
    "/v1/auth/challenge",
    { identityKey: b64Encode(identity.publicKey) },
  );

  const nonceBytes = Buffer.from(nonce, "base64");
  const signature = signChallenge(identity.secretKey, nonceBytes);

  return post<AuthResult>("/v1/auth/verify", {
    identityKey: b64Encode(identity.publicKey),
    nonce,
    signature: b64Encode(signature),
    device: {
      deviceId: `e2e-${identity.fingerprint.slice(0, 8)}`,
      deviceName: "E2E Test Device",
    },
  });
}

export async function refreshToken(refreshTok: string): Promise<TokenPair> {
  return post<TokenPair>("/v1/auth/refresh", { refreshToken: refreshTok });
}

export async function publishKeyBundle(userId: string, bundle: PreKeyBundle, token: string): Promise<void> {
  await post("/v1/keys/bundle", { userId, ...bundle }, token);
}

export async function fetchKeyBundle(userId: string, token: string): Promise<PreKeyBundle> {
  return get<PreKeyBundle>(`/v1/keys/bundle/${userId}`, token);
}

export async function getChatHistory(
  chatId: string,
  token: string,
  limit = 50,
  before?: number,
): Promise<{ messages: ChatMessage[] }> {
  const params = new URLSearchParams({ chatId, limit: String(limit) });
  if (before) params.set("before", String(before));
  return get<{ messages: ChatMessage[] }>(`/v1/chat/history?${params}`, token);
}

export async function sendMessage(
  chatId: string,
  sealedEnvelope: string,
  token: string,
): Promise<{ messageId: string }> {
  return post<{ messageId: string }>("/v1/chat/send", {
    chatId,
    sealedSenderEnvelope: sealedEnvelope,
    contentType: 1,
  }, token);
}
