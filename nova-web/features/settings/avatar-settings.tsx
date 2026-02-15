"use client";

import { useRef, useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useAuthStore } from "@shared/stores/auth-store";
import { useThemeStore } from "@shared/stores/theme-store";
import { useContactsStore } from "@shared/stores/contacts-store";
import { saveAvatarBlob, loadAvatarBlob, deleteAvatarBlob } from "@shared/lib/db";
import { api } from "@shared/lib/api";
import { novaWs } from "@shared/lib/ws";
import { FractalAvatar } from "@shared/ui/fractal-avatar";
import { Icon } from "@shared/ui/icon";
import { Upload, Trash2, User, Fingerprint, Loader2 } from "lucide-react";

const MAX_VARIANTS = 5;
const AVATAR_DB_KEY = "user-avatar";

function broadcastAvatarUpdate(avatarUrl: string | null) {
  const contacts = useContactsStore.getState().contacts;
  const contactIds = Array.from(contacts.keys());
  if (contactIds.length === 0) return;
  novaWs.sendText(JSON.stringify({
    type: "avatar_update",
    avatarUrl: avatarUrl ?? "",
    contacts: contactIds,
  }));
}

export function AvatarSettings() {
  const fingerprint = useAuthStore((s) => s.fingerprint) ?? "";
  const { customAvatarUrl, fractalVariant, setCustomAvatar, setFractalVariant } =
    useThemeStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    loadAvatarBlob(AVATAR_DB_KEY).then((blob) => {
      if (blob) setCustomAvatar(URL.createObjectURL(blob));
    });
  }, [setCustomAvatar]);

  const handleUpload = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file || !fingerprint) return;
      setUploading(true);
      try {
        const { uploadUrl } = await api.media.avatarUpload(
          fingerprint, file.type || "image/png",
        );
        const putResp = await fetch(uploadUrl, { method: "PUT", body: file });
        if (!putResp.ok) throw new Error(`upload failed: ${putResp.status}`);

        const avatarUrl = uploadUrl.split("?")[0];

        await saveAvatarBlob(AVATAR_DB_KEY, file);
        setCustomAvatar(URL.createObjectURL(file));
        broadcastAvatarUpdate(avatarUrl);
      } catch {
        // upload failed — silent for privacy
      } finally {
        setUploading(false);
        if (fileRef.current) fileRef.current.value = "";
      }
    },
    [fingerprint, setCustomAvatar],
  );

  const handleRemoveCustom = useCallback(async () => {
    await deleteAvatarBlob(AVATAR_DB_KEY);
    setCustomAvatar(null);
    broadcastAvatarUpdate(null);
  }, [setCustomAvatar]);

  const fpSeed = (variant: number) =>
    variant > 0 ? `${fingerprint}-v${variant}` : fingerprint;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Icon icon={User} size={16} className="text-text-secondary" />
        <h2 className="text-sm font-semibold text-text-primary uppercase tracking-wider">
          Аватар
        </h2>
      </div>

      <div className="flex items-start gap-6">
        <div className="flex flex-col items-center gap-3">
          <motion.div
            key={`${fractalVariant}-${customAvatarUrl}`}
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ duration: 0.2 }}
            className="relative"
          >
            {customAvatarUrl ? (
              <div
                className="w-20 h-20 rounded-md overflow-hidden bg-cover bg-center"
                style={{ backgroundImage: `url(${customAvatarUrl})`, borderRadius: "var(--radius-ui)" }}
              />
            ) : (
              <FractalAvatar fingerprint={fpSeed(fractalVariant)} size={80} />
            )}
            {uploading && (
              <div className="absolute inset-0 flex items-center justify-center bg-[var(--bg-primary)]/60 rounded-md">
                <Icon icon={Loader2} size={20} className="text-[var(--accent-color)] animate-spin" />
              </div>
            )}
          </motion.div>
          <span className="text-xs text-text-disabled font-mono">
            {fingerprint.slice(0, 8)}
          </span>
        </div>

        <div className="flex-1 space-y-3">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Icon icon={Fingerprint} size={14} className="text-text-secondary" />
              <span className="text-xs font-medium text-text-secondary">
                Фрактальный аватар
              </span>
            </div>
            <p className="text-xs text-text-disabled leading-relaxed mb-2">
              Генерируется детерминистически из вашего публичного ключа.
              Каждый вариант — уникальная визуализация того же ключа.
            </p>
            <div className="flex flex-wrap gap-2">
              {Array.from({ length: MAX_VARIANTS }, (_, i) => (
                <button
                  key={i}
                  onClick={() => setFractalVariant(i)}
                  className={`transition-all ${
                    fractalVariant === i && !customAvatarUrl
                      ? "ring-2 ring-[var(--accent-color)] ring-offset-1 ring-offset-[var(--bg-primary)]"
                      : "opacity-60 hover:opacity-100"
                  }`}
                >
                  <FractalAvatar fingerprint={fpSeed(i)} size={36} />
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-[var(--border-primary)] pt-3">
            <span className="text-xs font-medium text-text-secondary block mb-2">
              Собственное фото
            </span>
            <p className="text-xs text-text-disabled leading-relaxed mb-2">
              Загружается на сервер. Обновляется у контактов в реальном времени.
            </p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="flex items-center gap-2 px-3 py-1.5 text-xs surface hover:bg-[var(--bg-tertiary)] transition-colors disabled:opacity-50"
              >
                <Icon icon={uploading ? Loader2 : Upload} size={12} className={uploading ? "animate-spin" : ""} />
                {uploading ? "Загрузка..." : "Загрузить фото"}
              </button>
              {customAvatarUrl && !uploading && (
                <button
                  onClick={handleRemoveCustom}
                  className="flex items-center gap-2 px-3 py-1.5 text-xs text-nova-red hover:bg-nova-red/10 rounded transition-colors"
                >
                  <Icon icon={Trash2} size={12} />
                  Удалить
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        onChange={handleUpload}
        className="hidden"
      />
    </div>
  );
}
