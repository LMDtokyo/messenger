"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { Icon } from "@shared/ui/icon";
import { SectionHeading } from "@shared/ui/section-heading";
import { Monitor, Smartphone, Trash2, Loader2, RefreshCw, WifiOff } from "lucide-react";
import { api, ApiError, type SessionInfo } from "@shared/lib/api";
import { useAuthStore } from "@shared/stores/auth-store";

function deviceIcon(name: string) {
  const lower = name.toLowerCase();
  if (lower.includes("mobile") || lower.includes("android") || lower.includes("ios")) {
    return Smartphone;
  }
  return Monitor;
}

function detectDeviceName(): string {
  if (typeof navigator === "undefined") return "Koto Web";
  const ua = navigator.userAgent;
  if (ua.includes("Windows")) return "Koto Web (Windows)";
  if (ua.includes("Mac")) return "Koto Web (macOS)";
  if (ua.includes("Linux")) return "Koto Web (Linux)";
  return "Koto Web";
}

function pluralDevices(n: number): string {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return `${n} устройство`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return `${n} устройства`;
  return `${n} устройств`;
}

function formatLastSeen(ts: number, current: boolean): string {
  if (current) return "Это устройство";
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return "Только что";
  if (mins < 60) return `${mins}м назад`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}ч назад`;
  const days = Math.floor(hours / 24);
  return `${days}д назад`;
}

export function SessionsSection() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const fingerprint = useAuthStore((s) => s.fingerprint);
  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [apiAvailable, setApiAvailable] = useState(true);
  const [revoking, setRevoking] = useState<string | null>(null);
  const [revokeError, setRevokeError] = useState<string | null>(null);

  const localSession = useMemo<SessionInfo>(() => ({
    deviceId: fingerprint ?? "local",
    deviceName: detectDeviceName(),
    connectedAt: Date.now(),
    current: true,
  }), [fingerprint]);

  const loadSessions = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    try {
      const res = await api.auth.listSessions();
      setSessions(res.sessions);
      setApiAvailable(true);
    } catch (err) {
      setSessions([]);
      const unavailable =
        !(err instanceof ApiError) || err.isNetwork || err.isNotFound;
      setApiAvailable(!unavailable);
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const handleRevoke = useCallback(async (deviceId: string) => {
    setRevoking(deviceId);
    setRevokeError(null);
    try {
      await api.auth.revokeSession(deviceId);
      setSessions((prev) => prev.filter((s) => s.deviceId !== deviceId));
    } catch (err) {
      if (err instanceof ApiError && err.isNetwork) {
        setRevokeError("Нет связи с сервером");
      } else {
        setRevokeError("Не удалось отключить устройство");
      }
    } finally {
      setRevoking(null);
    }
  }, []);

  if (!isAuthenticated) {
    return (
      <div>
        <SectionHeading title="Активные сессии" icon={Monitor} />
        <div className="surface p-4 mt-2">
          <span className="text-xs text-text-disabled">Войдите для просмотра сессий</span>
        </div>
      </div>
    );
  }

  const displaySessions = apiAvailable && sessions.length > 0 ? sessions : [localSession];

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <SectionHeading title="Активные сессии" icon={Monitor} />
        <button
          onClick={loadSessions}
          disabled={loading}
          className="p-1.5 rounded hover:bg-[var(--bg-tertiary)] transition-colors"
        >
          <Icon icon={RefreshCw} size={14} className={`text-text-disabled ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      <div className="surface p-4">
        {loading && sessions.length === 0 && apiAvailable ? (
          <div className="flex items-center justify-center py-6">
            <Icon icon={Loader2} size={16} className="text-text-disabled animate-spin" />
          </div>
        ) : (
          <>
            <span className="text-xs text-text-disabled block mb-3">
              {pluralDevices(displaySessions.length)}
            </span>

            {!apiAvailable && (
              <div className="flex items-center gap-2 mb-3 p-2 rounded bg-[var(--bg-tertiary)]/50">
                <Icon icon={WifiOff} size={12} className="text-text-disabled shrink-0" />
                <span className="text-xs text-text-disabled">
                  Сервер недоступен — показано текущее устройство
                </span>
                <button
                  onClick={loadSessions}
                  disabled={loading}
                  className="text-xs text-[var(--accent-color)] hover:underline shrink-0 ml-auto"
                >
                  {loading ? "..." : "Повторить"}
                </button>
              </div>
            )}

            {revokeError && (
              <div className="flex items-center gap-2 mb-3 p-2 rounded bg-nova-red/10">
                <span className="text-xs text-nova-red">{revokeError}</span>
              </div>
            )}

            <div className="space-y-2">
              {displaySessions.map((s) => (
                <div key={s.deviceId} className="flex items-center gap-3 surface-elevated p-3">
                  <Icon icon={deviceIcon(s.deviceName)} size={16} className="text-text-secondary shrink-0" />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-text-primary truncate">{s.deviceName}</span>
                      {s.current && (
                        <span className="text-xs text-nova-mint bg-nova-mint/10 px-1.5 py-0.5 rounded">
                          текущее
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-text-disabled">{formatLastSeen(s.connectedAt, s.current)}</span>
                  </div>
                  {!s.current && (
                    <button
                      onClick={() => handleRevoke(s.deviceId)}
                      disabled={revoking === s.deviceId}
                      className="p-1.5 rounded hover:bg-nova-red/10 transition-colors group"
                    >
                      {revoking === s.deviceId ? (
                        <Icon icon={Loader2} size={14} className="text-text-disabled animate-spin" />
                      ) : (
                        <Icon icon={Trash2} size={14} className="text-text-disabled group-hover:text-nova-red" />
                      )}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
