"use client";

import { memo, useState, useEffect } from "react";
import { useAuthStore } from "@shared/stores/auth-store";
import { useThemeStore } from "@shared/stores/theme-store";
import { FractalAvatar } from "./fractal-avatar";

function isLocalhost(host: string): boolean {
  return !host || host === "localhost" || host.startsWith("127.") || host.startsWith("0.0.0.0");
}

function resolveMediaUrl(): string {
  const env = process.env.NEXT_PUBLIC_MEDIA_URL;
  if (env) return env;
  if (typeof window !== "undefined") {
    const host = window.location.hostname;
    if (!isLocalhost(host)) return window.location.origin;
  }
  return process.env.NEXT_PUBLIC_APP_URL ?? "https://koto.run";
}

const MEDIA_URL = resolveMediaUrl();

const avatarProbeCache = new Map<string, string | false>();
const avatarProbeInflight = new Set<string>();

export function avatarPublicUrl(fingerprint: string): string {
  return `${MEDIA_URL}/nova-media/avatars/${fingerprint}`;
}

const avatarInvalidateListeners = new Set<(fp: string) => void>();

export function invalidateAvatarProbe(fingerprint: string) {
  const fp = fingerprint.toLowerCase();
  avatarProbeCache.delete(fp);
  avatarProbeInflight.delete(fp);
  avatarInvalidateListeners.forEach((fn) => fn(fp));
}

interface UserAvatarProps {
  size?: number;
  className?: string;
}

export function UserAvatar({ size = 40, className }: UserAvatarProps) {
  const fingerprint = useAuthStore((s) => s.fingerprint) ?? "";
  const customAvatarUrl = useThemeStore((s) => s.customAvatarUrl);
  const fractalVariant = useThemeStore((s) => s.fractalVariant);
  const avatarChecked = useThemeStore((s) => s.avatarChecked);

  if (!avatarChecked) {
    return (
      <div
        className={className}
        style={{
          width: size,
          height: size,
          borderRadius: "35%",
          backgroundColor: "var(--bg-tertiary)",
        }}
      />
    );
  }

  if (customAvatarUrl) {
    return (
      <div
        className={className}
        style={{
          width: size,
          height: size,
          borderRadius: "35%",
          backgroundImage: `url(${customAvatarUrl})`,
          backgroundSize: "cover",
          backgroundPosition: "center",
        }}
      />
    );
  }

  const seed = fractalVariant > 0 ? `${fingerprint}-v${fractalVariant}` : fingerprint;
  return <FractalAvatar fingerprint={seed} size={size} className={className} />;
}

interface ContactAvatarProps {
  fingerprint: string;
  avatarUrl?: string;
  size?: number;
  className?: string;
  verified?: boolean;
}

export const ContactAvatar = memo(function ContactAvatar({ fingerprint: rawFp, avatarUrl, size = 40, className, verified }: ContactAvatarProps) {
  const fingerprint = rawFp.toLowerCase();
  const badgeSize = Math.max(12, Math.round(size * 0.35));

  const [probedUrl, setProbedUrl] = useState<string | null>(() => {
    if (avatarUrl) return null;
    const cached = avatarProbeCache.get(fingerprint);
    return typeof cached === "string" ? cached : null;
  });

  const [probeKey, setProbeKey] = useState(0);

  useEffect(() => {
    const handler = (fp: string) => {
      if (fp === fingerprint) setProbeKey((k) => k + 1);
    };
    avatarInvalidateListeners.add(handler);
    return () => { avatarInvalidateListeners.delete(handler); };
  }, [fingerprint]);

  useEffect(() => {
    if (avatarUrl || !fingerprint || fingerprint.length < 32) return;
    const cached = avatarProbeCache.get(fingerprint);
    if (cached !== undefined) {
      if (typeof cached === "string") {
        const fresh = probeKey > 0 ? `${cached.split("?")[0]}?t=${probeKey}` : cached;
        setProbedUrl(fresh);
      }
      return;
    }
    if (avatarProbeInflight.has(fingerprint)) return;
    avatarProbeInflight.add(fingerprint);
    let cancelled = false;
    const img = new globalThis.Image();
    const url = avatarPublicUrl(fingerprint);
    img.onload = () => {
      avatarProbeInflight.delete(fingerprint);
      avatarProbeCache.set(fingerprint, url);
      if (!cancelled) setProbedUrl(url);
    };
    img.onerror = () => {
      avatarProbeInflight.delete(fingerprint);
      avatarProbeCache.set(fingerprint, false);
    };
    img.src = url;
    return () => {
      cancelled = true;
    };
  }, [fingerprint, avatarUrl, probeKey]);

  const baseUrl = avatarUrl || probedUrl;
  const effectiveUrl = baseUrl && probeKey > 0
    ? `${baseUrl.split("?")[0]}?t=${probeKey}`
    : baseUrl;

  const avatar = effectiveUrl ? (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: "35%",
        backgroundImage: `url(${effectiveUrl})`,
        backgroundSize: "cover",
        backgroundPosition: "center",
      }}
    />
  ) : (
    <FractalAvatar fingerprint={fingerprint} size={size} />
  );

  return (
    <div className={className} style={{ position: "relative", width: size, height: size }}>
      {avatar}
      {verified && (
        <svg
          width={badgeSize}
          height={badgeSize}
          viewBox="0 0 16 16"
          fill="none"
          style={{ position: "absolute", bottom: -2, right: -2 }}
          aria-label="Verified contact"
        >
          <circle cx="8" cy="8" r="8" fill="#10B981" />
          <path d="M4.5 8.2L6.8 10.5L11.5 5.8" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </div>
  );
});
