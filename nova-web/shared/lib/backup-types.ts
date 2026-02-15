export interface BackupMeta {
  backupId: string;
  createdAt: number;
  sizeBytes: number;
  version: number;
  checksumSha256: string;
}

export interface BackupProgress {
  phase: "collecting" | "compressing" | "encrypting" | "uploading" | "done";
  percent: number;
}

export interface RestoreProgress {
  phase: "downloading" | "decrypting" | "decompressing" | "importing" | "done";
  percent: number;
}
