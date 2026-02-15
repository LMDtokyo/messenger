export interface UserIdentity {
  publicKey: string;
  fingerprint: string;
  displayName: string;
  avatarUrl?: string;
  createdAt: number;
}

export interface UserProfile {
  fingerprint: string;
  displayName: string;
  bio: string;
  avatarUrl?: string;
  isVerified: boolean;
}

export interface DeviceInfo {
  deviceId: string;
  deviceName: string;
  publicKey: string;
  lastActive: number;
}

export interface PresenceStatus {
  fingerprint: string;
  online: boolean;
  lastSeen?: number;
}

export interface UserStatus {
  emoji: string;
  text: string;
  updatedAt: number;
}

export interface ZkpReputation {
  credits: number;
  level: "newcomer" | "trusted" | "veteran";
  proofsGenerated: number;
}
