"use client";

type IncomingHandler = (chatId: string, fp: string, name: string, media: "voice" | "video", sdp?: string) => void;
type MissedHandler = (chatId: string, fp: string, media: "voice" | "video") => void;

let onIncoming: IncomingHandler | null = null;
let onMissed: MissedHandler | null = null;

let pendingIncoming: Parameters<IncomingHandler> | null = null;
let pendingMissed: Parameters<MissedHandler> | null = null;

export function registerCallHandlers(incoming: IncomingHandler, missed: MissedHandler): void {
  onIncoming = incoming;
  onMissed = missed;
  if (pendingIncoming) {
    incoming(...pendingIncoming);
    pendingIncoming = null;
  }
  if (pendingMissed) {
    missed(...pendingMissed);
    pendingMissed = null;
  }
}

export function dispatchIncomingCall(chatId: string, fp: string, name: string, media: "voice" | "video", sdp?: string): void {
  if (onIncoming) {
    onIncoming(chatId, fp, name, media, sdp);
  } else {
    console.warn("[call-dispatch] buffering incoming call, handlers not registered yet");
    pendingIncoming = [chatId, fp, name, media, sdp];
  }
}

export function dispatchMissedCall(chatId: string, fp: string, media: "voice" | "video"): void {
  if (onMissed) {
    onMissed(chatId, fp, media);
  } else {
    console.warn("[call-dispatch] buffering missed call, handlers not registered yet");
    pendingMissed = [chatId, fp, media];
  }
}
