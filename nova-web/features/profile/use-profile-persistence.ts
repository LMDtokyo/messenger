"use client";

import { useEffect, useRef } from "react";
import { useAuthStore } from "@shared/stores/auth-store";
import { useSettingsStore } from "@shared/stores/settings-store";
import { useThemeStore } from "@shared/stores/theme-store";
import {
  saveProfile,
  loadProfile,
  loadAvatarBlob,
  type StoredProfile,
} from "@shared/lib/db";

const PROFILE_ID = "self";
const AVATAR_DB_KEY = "user-avatar";

export function useProfilePersistence() {
  const fingerprint = useAuthStore((s) => s.fingerprint);
  const displayName = useSettingsStore((s) => s.displayName);
  const statusEmoji = useSettingsStore((s) => s.statusEmoji);
  const statusText = useSettingsStore((s) => s.statusText);
  const setDisplayName = useSettingsStore((s) => s.setDisplayName);
  const setStatusEmoji = useSettingsStore((s) => s.setStatusEmoji);
  const setStatusText = useSettingsStore((s) => s.setStatusText);
  const customAvatarUrl = useThemeStore((s) => s.customAvatarUrl);
  const setCustomAvatar = useThemeStore((s) => s.setCustomAvatar);
  const markAvatarChecked = useThemeStore((s) => s.markAvatarChecked);

  const initialized = useRef(false);

  useEffect(() => {
    if (!fingerprint || initialized.current) return;
    initialized.current = true;

    loadProfile(PROFILE_ID).then((stored) => {
      if (!stored) return;
      if (stored.displayName && !displayName) setDisplayName(stored.displayName);
      if (stored.statusEmoji && !statusEmoji) setStatusEmoji(stored.statusEmoji);
      if (stored.statusText && !statusText) setStatusText(stored.statusText);
    });

    loadAvatarBlob(AVATAR_DB_KEY).then((blob) => {
      if (blob) {
        setCustomAvatar(URL.createObjectURL(blob));
      } else if (customAvatarUrl?.startsWith("blob:")) {
        setCustomAvatar(null);
      }
      markAvatarChecked();
    });
  }, [fingerprint]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!fingerprint) return;
    const profile: StoredProfile = {
      id: PROFILE_ID,
      displayName,
      statusEmoji,
      statusText,
      updatedAt: Date.now(),
    };
    saveProfile(profile);
  }, [fingerprint, displayName, statusEmoji, statusText]);
}
