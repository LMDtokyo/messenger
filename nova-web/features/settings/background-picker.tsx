"use client";

import { useRef, useCallback } from "react";
import { useThemeStore } from "@shared/stores/theme-store";
import { BG_PRESETS, type ChatBackground } from "@shared/config/themes";
import { Icon } from "@shared/ui/icon";
import { Check, Upload, Trash2 } from "lucide-react";

const DB_NAME = "nova-media";
const STORE_NAME = "chat-backgrounds";

export function BackgroundPicker() {
  const { chatBackground, setChatBackground } = useThemeStore();
  const fileRef = useRef<HTMLInputElement>(null);

  const handleImageUpload = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      const blob = new Blob([await file.arrayBuffer()], { type: file.type });
      await saveToIndexedDB(blob);
      const url = URL.createObjectURL(blob);
      setChatBackground({ type: "image", value: url });
    },
    [setChatBackground]
  );

  const handleClearImage = useCallback(() => {
    setChatBackground({ type: "solid", value: "transparent" });
    clearIndexedDB();
  }, [setChatBackground]);

  const isMatch = (bg: ChatBackground) =>
    bg.type === chatBackground.type && bg.value === chatBackground.value;

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-4 gap-2">
        {BG_PRESETS.map((bg, i) => {
          const active = isMatch(bg);
          return (
            <button
              key={i}
              onClick={() => setChatBackground(bg)}
              className={`aspect-[4/3] rounded overflow-hidden transition-all relative ${
                active
                  ? "ring-2 ring-[var(--accent-color)]"
                  : "ring-1 ring-[var(--border-primary)] hover:ring-[var(--accent-color-30)]"
              }`}
              style={{
                background:
                  bg.type === "solid"
                    ? bg.value === "transparent"
                      ? "var(--bg-primary)"
                      : bg.value
                    : bg.value,
              }}
            >
              {active && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/30">
                  <Icon icon={Check} size={16} className="text-[var(--accent-color)]" />
                </div>
              )}
              {bg.value === "transparent" && (
                <span className="text-xs text-text-disabled absolute inset-0 flex items-center justify-center">
                  None
                </span>
              )}
            </button>
          );
        })}

        <button
          onClick={() => fileRef.current?.click()}
          className="aspect-[4/3] rounded border-2 border-dashed border-[var(--border-primary)]
                     flex flex-col items-center justify-center gap-1
                     hover:border-[var(--accent-color-30)] transition-colors"
        >
          <Icon icon={Upload} size={16} className="text-text-disabled" />
          <span className="text-xs text-text-disabled">Загрузить</span>
        </button>
      </div>

      {chatBackground.type === "image" && (
        <button
          onClick={handleClearImage}
          className="flex items-center gap-2 text-xs text-nova-red hover:underline"
        >
          <Icon icon={Trash2} size={12} />
          Удалить фоновое изображение
        </button>
      )}

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        onChange={handleImageUpload}
        className="hidden"
      />
    </div>
  );
}

async function saveToIndexedDB(blob: Blob) {
  return new Promise<void>((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(blob, "current");
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    };
    req.onerror = () => reject(req.error);
  });
}

async function clearIndexedDB() {
  return new Promise<void>((resolve) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onsuccess = () => {
      const db = req.result;
      if (db.objectStoreNames.contains(STORE_NAME)) {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).delete("current");
        tx.oncomplete = () => resolve();
      } else {
        resolve();
      }
    };
    req.onerror = () => resolve();
  });
}
