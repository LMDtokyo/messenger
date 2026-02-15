import type { BackupMeta } from "@shared/lib/backup-types";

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

let tokenGetter: (() => string | null) | null = null;

export function setBackupTokenGetter(fn: () => string | null) {
  tokenGetter = fn;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = tokenGetter?.();
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (token) headers["Authorization"] = `Bearer ${token}`;
  const res = await fetch(`${API_URL}${path}`, { ...init, headers });
  if (!res.ok) {
    const body = await res.json().catch(() => ({ error: "Unknown error" }));
    throw new Error(body.error ?? `HTTP ${res.status}`);
  }
  return res.json();
}

export const backupApi = {
  requestUpload(ownerFingerprint: string, sizeBytes: number, checksumSha256: string) {
    return request<{ backupId: string; uploadUrl: string }>("/v1/backup/upload", {
      method: "POST",
      body: JSON.stringify({ ownerFingerprint, sizeBytes, checksumSha256 }),
    });
  },
  confirm(backupId: string, ownerFingerprint: string) {
    return request<{ backup: BackupMeta }>("/v1/backup/confirm", {
      method: "POST",
      body: JSON.stringify({ backupId, ownerFingerprint }),
    });
  },
  getLatest(fingerprint: string) {
    return request<BackupMeta>(`/v1/backup/latest?fingerprint=${fingerprint}`);
  },
  getDownloadUrl(fingerprint: string) {
    return request<{ downloadUrl: string }>(`/v1/backup/download?fingerprint=${fingerprint}`);
  },
  deleteBackup(ownerFingerprint: string) {
    return request<{ status: string }>("/v1/backup", {
      method: "DELETE",
      body: JSON.stringify({ ownerFingerprint }),
    });
  },
};
