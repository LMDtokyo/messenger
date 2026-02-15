import { request } from "./api";

export interface BotDTO {
  botId: string;
  ownerId: string;
  displayName: string;
  description: string;
  avatarUrl: string;
  createdAt: number;
  active: boolean;
}

export interface BotReplyDTO {
  content: string;
  inlineButtons?: { text: string; callbackData: string }[];
}

export const botApi = {
  register(displayName: string, description: string) {
    return request<{ bot: BotDTO; botToken: string }>("/v1/bot/register", {
      method: "POST",
      body: JSON.stringify({ displayName, description }),
    });
  },
  get(botId: string) {
    return request<{ bot: BotDTO }>(`/v1/bot/${botId}`);
  },
  list(offset?: number, limit?: number) {
    const params = new URLSearchParams();
    if (offset != null) params.set("offset", String(offset));
    if (limit != null) params.set("limit", String(limit));
    const qs = params.toString();
    return request<{ bots: BotDTO[]; total: number }>(`/v1/bot/list${qs ? `?${qs}` : ""}`);
  },
  revoke(botId: string) {
    return request<{ status: string }>("/v1/bot/revoke", {
      method: "POST",
      body: JSON.stringify({ botId }),
    });
  },
  send(botToken: string, recipientFingerprint: string, content: string, contentType: number) {
    return request<{ messageId: string; timestamp: number }>("/v1/bot/send", {
      method: "POST",
      body: JSON.stringify({ botToken, recipientFingerprint, content, contentType }),
    });
  },
  startConversation(botId: string) {
    return request<{ status: string }>("/v1/bot/conversation/start", {
      method: "POST",
      body: JSON.stringify({ botId }),
    });
  },
  sendUserMessage(botId: string, content: string) {
    return request<{ messageId: string; timestamp: number; botReply?: BotReplyDTO }>("/v1/bot/user-message", {
      method: "POST",
      body: JSON.stringify({ botId, content }),
    });
  },
  sendCallback(botId: string, messageId: string, callbackData: string) {
    return request<{ callbackId: string; timestamp: number }>("/v1/bot/callback", {
      method: "POST",
      body: JSON.stringify({ botId, messageId, callbackData }),
    });
  },
  sendMedia(botToken: string, recipientFingerprint: string, sizeBytes: number, contentType: string, caption?: string) {
    return request<{ mediaId: string; uploadUrl: string }>("/v1/bot/sendMedia", {
      method: "POST",
      body: JSON.stringify({ botToken, recipientFingerprint, sizeBytes, contentType, caption }),
    });
  },
  confirmMedia(botToken: string, mediaId: string) {
    return request<{ messageId: string; timestamp: number; downloadUrl: string }>("/v1/bot/confirmMedia", {
      method: "POST",
      body: JSON.stringify({ botToken, mediaId }),
    });
  },
  getCommands(botId: string) {
    return request<{ commands: { command: string; description: string }[] }>(`/v1/bot/${botId}/commands`);
  },
};
