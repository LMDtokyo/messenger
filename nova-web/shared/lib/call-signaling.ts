"use client";

import { novaWs } from "./ws";

export interface SignalingMessage {
  type: "call:offer" | "call:answer" | "call:ice" | "call:end" | "call:reject" | "call:busy" | "call:ice-restart";
  chatId: string;
  sdp?: string;
  candidate?: RTCIceCandidateInit;
  media?: "voice" | "video";
}

type SignalingHandler = (msg: SignalingMessage) => void;

export class CallSignaling {
  readonly chatId: string;
  private handlers = new Map<string, Set<SignalingHandler>>();
  private buffered: SignalingMessage[] = [];
  private disposeWs: (() => void) | null = null;

  constructor(chatId: string) {
    this.chatId = chatId;
    this.disposeWs = novaWs.on("message", this.onWsMessage);
  }

  private onWsMessage = (data: Uint8Array) => {
    let msg: SignalingMessage;
    try {
      const text = new TextDecoder().decode(data);
      const parsed = JSON.parse(text);
      if (!parsed.type?.startsWith("call:") || parsed.chatId !== this.chatId) return;
      msg = parsed as SignalingMessage;
    } catch {
      return;
    }
    const set = this.handlers.get(msg.type);
    if (set && set.size > 0) {
      set.forEach((fn) => fn(msg));
    } else {
      this.buffered.push(msg);
    }
  };

  private send(msg: SignalingMessage): void {
    novaWs.sendText(JSON.stringify(msg));
  }

  sendOffer(sdp: RTCSessionDescriptionInit, media: "voice" | "video"): void {
    this.send({ type: "call:offer", chatId: this.chatId, sdp: sdp.sdp ?? "", media });
  }

  sendAnswer(sdp: RTCSessionDescriptionInit): void {
    this.send({ type: "call:answer", chatId: this.chatId, sdp: sdp.sdp ?? "" });
  }

  sendIceCandidate(candidate: RTCIceCandidate): void {
    this.send({
      type: "call:ice",
      chatId: this.chatId,
      candidate: candidate.toJSON(),
    });
  }

  sendEnd(): void {
    this.send({ type: "call:end", chatId: this.chatId });
  }

  sendReject(): void {
    this.send({ type: "call:reject", chatId: this.chatId });
  }

  sendBusy(): void {
    this.send({ type: "call:busy", chatId: this.chatId });
  }

  onOffer(cb: (sdp: RTCSessionDescriptionInit, media: "voice" | "video") => void): () => void {
    return this.on("call:offer", (msg) => {
      cb({ type: "offer", sdp: msg.sdp }, msg.media ?? "voice");
    });
  }

  onAnswer(cb: (sdp: RTCSessionDescriptionInit) => void): () => void {
    return this.on("call:answer", (msg) => {
      cb({ type: "answer", sdp: msg.sdp });
    });
  }

  onIceCandidate(cb: (candidate: RTCIceCandidateInit) => void): () => void {
    return this.on("call:ice", (msg) => {
      if (msg.candidate) cb(msg.candidate);
    });
  }

  onEnd(cb: () => void): () => void {
    return this.on("call:end", () => cb());
  }

  onReject(cb: () => void): () => void {
    return this.on("call:reject", () => cb());
  }

  onBusy(cb: () => void): () => void {
    return this.on("call:busy", () => cb());
  }

  sendIceRestart(sdp: RTCSessionDescriptionInit): void {
    this.send({ type: "call:ice-restart", chatId: this.chatId, sdp: sdp.sdp ?? "" });
  }

  onIceRestart(cb: (sdp: RTCSessionDescriptionInit) => void): () => void {
    return this.on("call:ice-restart", (msg) => {
      cb({ type: "offer", sdp: msg.sdp });
    });
  }

  private on(eventType: string, cb: SignalingHandler): () => void {
    if (!this.handlers.has(eventType)) {
      this.handlers.set(eventType, new Set());
    }
    const set = this.handlers.get(eventType)!;
    set.add(cb);

    const pending = this.buffered.filter((m) => m.type === eventType);
    if (pending.length > 0) {
      this.buffered = this.buffered.filter((m) => m.type !== eventType);
      for (const msg of pending) cb(msg);
    }

    return () => set.delete(cb);
  }

  dispose(): void {
    this.disposeWs?.();
    this.disposeWs = null;
    this.handlers.clear();
    this.buffered.length = 0;
  }
}
