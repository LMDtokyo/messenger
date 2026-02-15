"use client";

import { useProfilePersistence } from "./use-profile-persistence";

export function ProfileInit() {
  useProfilePersistence();
  return null;
}
