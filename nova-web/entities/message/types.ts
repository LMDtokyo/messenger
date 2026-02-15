export interface EncryptedEnvelope {
  recipientFingerprint: string;
  sealedPayload: ArrayBuffer;
  timestamp: number;
}

export interface SpoilerMark {
  start: number;
  end: number;
  type: "text" | "media";
  mediaIndex?: number;
}

export interface Attachment {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  mediaId?: string;
  blobUrl?: string;
  isVoice?: boolean;
  durationMs?: number;
  waveform?: number[];
}

export interface InlineButton {
  text: string;
  callbackData: string;
}

export interface CallEvent {
  direction: "outgoing" | "incoming";
  media: "voice" | "video";
  duration?: number;
  endReason: "completed" | "rejected" | "missed" | "busy" | "failed" | "cancelled";
}

export interface ReplyTo {
  id: string;
  content: string;
  senderFingerprint: string;
  attachments?: Pick<Attachment, "name" | "mimeType">[];
}

export interface DecryptedMessage {
  id: string;
  seq: number;
  chatId: string;
  senderFingerprint: string;
  content: string;
  timestamp: number;
  status: MessageStatus;
  sealedSender: boolean;
  isSaved?: boolean;
  spoilerMarks?: SpoilerMark[];
  attachments?: Attachment[];
  ttlSeconds?: number;
  expiresAt?: number;
  inlineButtons?: InlineButton[];
  replyTo?: ReplyTo;
  callEvent?: CallEvent;
}

export type MessageStatus =
  | "sending"
  | "sent"
  | "delivered"
  | "read"
  | "failed";

export interface ChatPreview {
  chatId: string;
  fingerprint: string;
  displayName: string;
  avatarUrl?: string;
  lastMessage?: string;
  lastMessageTime?: number;
  unreadCount: number;
  online: boolean;
  sealedSender: boolean;
  isBot?: boolean;
}

export interface ChatInfo {
  chatId: string;
  participants: string[];
  createdAt: number;
  isGroup: boolean;
}
