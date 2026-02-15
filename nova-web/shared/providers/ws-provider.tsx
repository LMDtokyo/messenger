"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@shared/stores/auth-store";
import { useChatStore } from "@shared/stores/chat-store";
import { useContactsStore } from "@shared/stores/contacts-store";
import { usePresenceStore } from "@shared/stores/presence-store";
import { novaWs } from "@shared/lib/ws";
import { setTokenGetter, setTokenRefresher } from "@shared/lib/api";
import { setBackupTokenGetter } from "@features/settings/backup-api";
import { useBackupStore } from "@shared/stores/backup-store";
import { db } from "@shared/lib/db";
import { useExpiredCleanup } from "@shared/hooks/use-expired-cleanup";
import { useVersionCheck } from "@shared/hooks/use-version-check";
import { RestorePrompt } from "@shared/ui/restore-prompt";
import { initStorageKey, hasStorageKey } from "@shared/lib/storage-key-provider";
import { notificationSound } from "@shared/lib/notification-sound";

function collectFingerprints(): string[] {
  const contacts = useContactsStore.getState().contacts;
  const previews = useChatStore.getState().chatPreviews;
  const fpSet = new Set<string>();
  for (const key of contacts.keys()) {
    if (key.length >= 32) fpSet.add(key);
  }
  for (const p of previews) {
    if (!p.fingerprint) continue;
    if (p.fingerprint.length >= 32) {
      fpSet.add(p.fingerprint);
    } else {
      for (const fp of contacts.keys()) {
        if (fp.startsWith(p.fingerprint.toLowerCase())) {
          fpSet.add(fp);
          break;
        }
      }
    }
  }
  return Array.from(fpSet);
}

function startPresencePolling() {
  if (collectFingerprints().length > 0) {
    usePresenceStore.getState().startPolling(collectFingerprints);
  }
}

export function WsProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    if (useAuthStore.persist.hasHydrated()) {
      setHydrated(true);
    } else {
      const unsub = useAuthStore.persist.onFinishHydration(() => setHydrated(true));
      return unsub;
    }
  }, []);

  useEffect(() => {
    if (hydrated && !isAuthenticated) {
      fetch(`${process.env.NEXT_PUBLIC_API_URL ?? ""}/v1/auth/session-cookie`, {
        method: "DELETE",
        credentials: "include",
      }).catch(() => {});
      router.replace("/create");
    }
  }, [hydrated, isAuthenticated, router]);

  useExpiredCleanup();
  useVersionCheck();

  useEffect(() => {
    setTokenGetter(() => useAuthStore.getState().accessToken);
    setTokenRefresher(() => useAuthStore.getState().refreshSession());
    setBackupTokenGetter(() => useAuthStore.getState().accessToken);
    novaWs.setTokenGetter(() => useAuthStore.getState().accessToken);
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;

    let cancelled = false;
    let cleanupFns: (() => void)[] = [];

    const boot = async () => {
      if (!hasStorageKey()) {
        const pk = useAuthStore.getState().publicKey;
        if (pk) {
          const bytes = new Uint8Array(pk.length / 2);
          for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(pk.slice(i * 2, i * 2 + 2), 16);
          await initStorageKey(bytes);
        }
      }
      if (cancelled) return;

      let token = useAuthStore.getState().accessToken;
      if (!token) {
        const ok = await useAuthStore.getState().refreshSession();
        if (!ok || cancelled) return;
        token = useAuthStore.getState().accessToken;
        if (!token) return;
      }
      if (cancelled) return;

      useChatStore.getState().loadAllPreviews().then(async () => {
        const count = await db.messages.count();
        if (count === 0) {
          const meta = await useBackupStore.getState().checkRemoteBackup();
          if (meta) useBackupStore.setState({ pendingRestore: meta });
        }
      });

      novaWs.connect(token);
      const unsubWs = useChatStore.getState().initWsListener();

      const unsubReconnect = novaWs.on("reconnect", () => {
        useChatStore.getState().syncHistory();
      });

      const unlockAudio = () => {
        notificationSound.unlock();
        document.removeEventListener("click", unlockAudio);
        document.removeEventListener("keydown", unlockAudio);
      };
      document.addEventListener("click", unlockAudio, { once: true });
      document.addEventListener("keydown", unlockAudio, { once: true });

      const onSwMessage = (e: MessageEvent) => {
        if (e.data?.type === "notification-click" && e.data.chatId) {
          useChatStore.getState().setActiveChat(e.data.chatId);
        }
      };
      navigator.serviceWorker?.addEventListener("message", onSwMessage);

      useContactsStore.getState().loadContacts().then(() => {
        startPresencePolling();
      });

      cleanupFns = [unsubWs, unsubReconnect, () => navigator.serviceWorker?.removeEventListener("message", onSwMessage)];
    };

    boot();

    return () => {
      cancelled = true;
      for (const fn of cleanupFns) fn();
      usePresenceStore.getState().stopPolling();
      novaWs.disconnect();
    };
  }, [isAuthenticated]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      {children}
      <RestorePrompt />
    </>
  );
}
