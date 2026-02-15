import { botApi } from "./api-bot";
import { backupApi } from "@features/settings/backup-api";

function isLocalhost(host: string): boolean {
  return !host || host === "localhost" || host.startsWith("127.") || host.startsWith("0.0.0.0");
}

function resolveApiUrl(): string {
  const env = process.env.NEXT_PUBLIC_API_URL;
  if (env) return env;
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    if (!isLocalhost(host)) return window.location.origin;
  }
  return "https://koto.run";
}

const API_URL = resolveApiUrl();
const OHTTP_RELAY = process.env.OHTTP_RELAY_URL;

let tokenGetter: (() => string | null) | null = null;
let tokenRefresher: (() => Promise<boolean>) | null = null;
let _serverTimeDelta = 0;

export function getServerTimeDelta(): number {
  return _serverTimeDelta;
}

export function serverNow(): number {
  return Date.now() + _serverTimeDelta;
}

export function setTokenGetter(fn: () => string | null) {
  tokenGetter = fn;
}

export function setTokenRefresher(fn: () => Promise<boolean>) {
  tokenRefresher = fn;
}

const STATUS_MESSAGES: Record<number, string> = {
  0: "Нет связи с сервером",
  400: "Некорректный запрос",
  401: "Сессия истекла. Войдите заново",
  403: "Доступ запрещён",
  404: "Ресурс не найден",
  409: "Конфликт данных",
  429: "Слишком много запросов. Подождите",
  500: "Ошибка сервера. Попробуйте позже",
  502: "Сервер временно недоступен",
  503: "Сервер на обслуживании",
};

export class ApiError extends Error {
  constructor(public status: number, rawMessage: string) {
    super(rawMessage);
    this.name = "ApiError";
  }

  get userMessage(): string {
    return STATUS_MESSAGES[this.status] ?? "Ошибка синхронизации";
  }

  get isNetwork(): boolean {
    return this.status === 0;
  }

  get isNotFound(): boolean {
    return this.status === 404;
  }

  get isUnauthorized(): boolean {
    return this.status === 401;
  }
}

function credentialsFor(url: string): RequestCredentials {
  if (OHTTP_RELAY && url.startsWith(OHTTP_RELAY)) return "omit";
  return "include";
}

async function safeFetch(url: string, options: RequestInit): Promise<Response> {
  try {
    return await fetch(url, { credentials: credentialsFor(url), ...options });
  } catch {
    throw new ApiError(0, "Network unavailable");
  }
}

export async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const url = OHTTP_RELAY
    ? `${OHTTP_RELAY}/proxy?target=${encodeURIComponent(API_URL + path)}`
    : `${API_URL}${path}`;

  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");

  if (OHTTP_RELAY) {
    const token = tokenGetter?.();
    if (token) headers.set("Authorization", `Bearer ${token}`);
  }

  const res = await safeFetch(url, { ...options, headers });

  if (res.status === 401 && tokenRefresher) {
    const ok = await tokenRefresher();
    if (ok) {
      if (OHTTP_RELAY) {
        const freshToken = tokenGetter?.();
        if (freshToken) headers.set("Authorization", `Bearer ${freshToken}`);
      }
      const retry = await safeFetch(url, { ...options, headers });
      if (!retry.ok) throw new ApiError(retry.status, await retry.text());
      return retry.json();
    }
  }

  if (!res.ok) throw new ApiError(res.status, await res.text());
  syncClock(res);
  return res.json();
}

function syncClock(res: Response) {
  const dateHeader = res.headers.get("Date");
  if (!dateHeader) return;
  const serverTime = new Date(dateHeader).getTime();
  if (Number.isNaN(serverTime)) return;
  _serverTimeDelta = serverTime - Date.now();
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

export interface AuthResponse {
  tokens: TokenPair;
  userId: string;
}

export interface SessionInfo {
  deviceId: string;
  deviceName: string;
  connectedAt: number;
  current: boolean;
}

export interface GroupDTO {
  groupId: string;
  name: string;
  description: string;
  creatorFingerprint: string;
  createdAt: number;
  memberCount: number;
  maxMembers: number;
}

export interface GroupMemberDTO {
  fingerprint: string;
  role: number;
  joinedAt: number;
}

export interface GroupInviteDTO {
  inviteId: string;
  groupId: string;
  expiresAt: number;
  includeHistory: boolean;
  historyCount: number;
}

export interface ContactDTO {
  fingerprint: string;
  displayName: string;
  publicKey: string;
  avatarUrl?: string;
  addedAt?: number;
  verified: boolean;
}

export type { BotDTO, BotReplyDTO } from "./api-bot";

export interface SettingsDTO {
  displayName: string;
  privacyOverlayEnabled: boolean;
  panicHotkey: string;
  panicCleanMessages: boolean;
  panicCleanKeys: boolean;
  panicCleanMedia: boolean;
  ohttpRelay: string;
  cacheRetentionDays: number;
  statusEmoji: string;
  statusText: string;
  notificationsEnabled: boolean;
  notificationSound: boolean;
  notificationMode: string;
  notifyDMs: boolean;
  notifyGroups: boolean;
  anonymousPush: boolean;
  hidePreview: boolean;
  autoCleanupEnabled: boolean;
  autoCleanupDays: number;
  autoDestructDays: number;
  themeId: string;
  accentColor: string;
  borderRadius: number;
  bubbleStyle: string;
  chatBgType: string;
  chatBgValue: string;
  fractalVariant: number;
}

export const api = {
  auth: {
    getChallenge(identityKeyB64: string) {
      return request<{ nonce: string; expiresAt: number }>("/v1/auth/challenge", {
        method: "POST",
        body: JSON.stringify({ identityKey: identityKeyB64 }),
      });
    },
    verifySignature(identityKeyB64: string, nonceB64: string, signatureB64: string, device: { deviceId: string; deviceName: string }) {
      return request<AuthResponse>("/v1/auth/verify", {
        method: "POST",
        body: JSON.stringify({ identityKey: identityKeyB64, nonce: nonceB64, signature: signatureB64, device }),
      });
    },
    register(req: {
      keyBundle: { identityKey: string; signedPreKey: { key: string; signature: string; keyId: number }; oneTimePreKeys: string[] };
      proofOfWork: { algorithm: string; nonce: string; counter: number; difficulty: number };
      device: { deviceId: string; deviceName: string };
    }) {
      return request<AuthResponse>("/v1/auth/register", { method: "POST", body: JSON.stringify(req) });
    },
    async refresh(refreshToken?: string): Promise<TokenPair> {
      const url = OHTTP_RELAY
        ? `${OHTTP_RELAY}/proxy?target=${encodeURIComponent(API_URL + "/v1/auth/refresh")}`
        : `${API_URL}/v1/auth/refresh`;
      const body = (OHTTP_RELAY && refreshToken)
        ? JSON.stringify({ refreshToken })
        : undefined;
      const res = await safeFetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
      });
      if (!res.ok) throw new ApiError(res.status, await res.text());
      syncClock(res);
      return res.json();
    },
    listSessions() {
      return request<{ sessions: SessionInfo[] }>("/v1/auth/sessions");
    },
    revokeSession(deviceId: string) {
      return request<void>("/v1/auth/sessions", {
        method: "DELETE",
        body: JSON.stringify({ deviceId }),
      });
    },
    setAutoDestruct(periodDays: number) {
      return request<void>("/v1/auth/auto-destruct", {
        method: "POST",
        body: JSON.stringify({ periodDays }),
      });
    },
  },
  presence: {
    getStatus(userId: string) {
      return request<{ userId: string; online: boolean; lastSeen: number }>(`/v1/presence/${userId}`);
    },
    getBulkStatus(userIds: string[]) {
      return request<{ presences: { userId: string; online: boolean; lastSeen: number }[] }>("/v1/presence/bulk", {
        method: "POST",
        body: JSON.stringify({ userIds }),
      });
    },
  },
  chat: {
    send(chatId: string, recipientFingerprint: string, sealedSenderEnvelope: string, contentType = 1, ttlSeconds = 0) {
      return request<{ chatId: string; messageId: string; timestamp: number }>("/v1/chat/send", {
        method: "POST",
        body: JSON.stringify({ chatId, recipientFingerprint, sealedSenderEnvelope, contentType, ttlSeconds }),
      });
    },
    getHistory(chatId: string, before?: number, limit = 50) {
      const params = new URLSearchParams({ chatId, limit: String(limit) });
      if (before) params.set("before", String(before));
      return request<{ messages: { chatId: string; messageId: string; timestamp: number; sealedSenderEnvelope: string; contentType: number }[] }>(
        `/v1/chat/history?${params}`
      );
    },
    ack(chatId: string, messageId: string, senderFingerprint: string, status: number) {
      return request<{ status: string }>("/v1/chat/ack", {
        method: "POST",
        body: JSON.stringify({ chatId, messageId, senderFingerprint, status }),
      });
    },
    getChats(limit = 100) {
      return request<{ chats: { chatId: string; lastMessageAt: number; unreadCount: number }[] }>(
        `/v1/chat/chats?limit=${limit}`
      );
    },
  },
  keys: {
    getBundle(fingerprint: string) {
      return request<{ identityKey: string; signedPreKey?: string; preKeySignature?: string; preKeyId?: number; oneTimePreKey?: string }>(
        `/v1/keys/bundle/${fingerprint}`
      );
    },
  },
  user: {
    getContacts() {
      return request<{ contacts: ContactDTO[] }>("/v1/user/contacts");
    },
    addContact(contact: ContactDTO) {
      return request<{ status: string }>("/v1/user/contacts", {
        method: "POST",
        body: JSON.stringify(contact),
      });
    },
    removeContact(fingerprint: string) {
      return request<{ status: string }>("/v1/user/contacts", {
        method: "DELETE",
        body: JSON.stringify({ fingerprint }),
      });
    },
    updateContact(contact: ContactDTO) {
      return request<{ status: string }>("/v1/user/contacts", {
        method: "PUT",
        body: JSON.stringify(contact),
      });
    },
    syncContacts(contacts: ContactDTO[], lastSyncAt: number) {
      return request<{ contacts: ContactDTO[]; deletedFingerprints: string[]; serverTimestamp: number }>("/v1/user/contacts/sync", {
        method: "POST",
        body: JSON.stringify({ contacts, lastSyncAt }),
      });
    },
    saveSettings(settings: SettingsDTO) {
      return request<{ status: string }>("/v1/user/settings", {
        method: "POST",
        body: JSON.stringify(settings),
      });
    },
    loadSettings() {
      return request<SettingsDTO>("/v1/user/settings");
    },
  },
  media: {
    requestUpload(ownerFingerprint: string, sizeBytes: number, contentType: string) {
      return request<{ mediaId: string; uploadUrl: string }>("/v1/media/upload", {
        method: "POST",
        body: JSON.stringify({ ownerFingerprint, sizeBytes, contentType }),
      });
    },
    confirmUpload(mediaId: string, ownerFingerprint: string, encryptedHash: string) {
      return request<{ file: { mediaId: string; status: number } }>("/v1/media/confirm", {
        method: "POST",
        body: JSON.stringify({ mediaId, ownerFingerprint, encryptedHash }),
      });
    },
    requestDownload(mediaId: string) {
      return request<{ downloadUrl: string }>(`/v1/media/download/${mediaId}`);
    },
    avatarUpload(fingerprint: string, contentType: string) {
      return request<{ uploadUrl: string }>("/v1/media/avatar/upload", {
        method: "POST",
        body: JSON.stringify({ fingerprint, contentType }),
      });
    },
  },
  group: {
    create(name: string, description: string, maxMembers: number, initialMembers: string[]) {
      return request<GroupDTO>("/v1/group/create", {
        method: "POST",
        body: JSON.stringify({ name, description, maxMembers, initialMembers }),
      });
    },
    get(groupId: string) {
      return request<GroupDTO>(`/v1/group/${groupId}`);
    },
    update(groupId: string, data: { name?: string; description?: string; maxMembers?: number }) {
      return request<GroupDTO>(`/v1/group/${groupId}`, {
        method: "PUT",
        body: JSON.stringify(data),
      });
    },
    remove(groupId: string) {
      return request<{ status: string }>(`/v1/group/${groupId}`, { method: "DELETE" });
    },
    list(limit = 50) {
      return request<{ groups: GroupDTO[] }>(`/v1/group/list?limit=${limit}`);
    },
    addMember(groupId: string, fingerprint: string, role = 3) {
      return request<{ status: string }>(`/v1/group/${groupId}/members`, {
        method: "POST",
        body: JSON.stringify({ fingerprint, role }),
      });
    },
    removeMember(groupId: string, fingerprint: string) {
      return request<{ status: string }>(`/v1/group/${groupId}/members`, {
        method: "DELETE",
        body: JSON.stringify({ fingerprint }),
      });
    },
    updateRole(groupId: string, fingerprint: string, role: number) {
      return request<{ status: string }>(`/v1/group/${groupId}/members/role`, {
        method: "PUT",
        body: JSON.stringify({ fingerprint, role }),
      });
    },
    getMembers(groupId: string) {
      return request<{ members: GroupMemberDTO[] }>(`/v1/group/${groupId}/members`);
    },
    leave(groupId: string) {
      return request<{ status: string }>(`/v1/group/${groupId}/leave`, { method: "POST" });
    },
    createInvite(groupId: string, includeHistory: boolean, historyCount = 100, expiresAt?: number) {
      return request<GroupInviteDTO>(`/v1/group/${groupId}/invite`, {
        method: "POST",
        body: JSON.stringify({ includeHistory, historyCount, expiresAt }),
      });
    },
    joinByInvite(inviteId: string) {
      return request<GroupDTO>(`/v1/group/join/${inviteId}`, { method: "POST" });
    },
    revokeInvite(inviteId: string) {
      return request<{ status: string }>(`/v1/group/invite/${inviteId}`, { method: "DELETE" });
    },
    getInvite(inviteId: string) {
      return request<GroupInviteDTO>(`/v1/group/invite/${inviteId}`);
    },
  },
  bot: botApi,
  backup: backupApi,
};
