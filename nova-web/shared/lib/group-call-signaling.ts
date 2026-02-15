"use client";

import { novaWs } from "./ws";

export interface GroupSignalingMessage {
  type:
    | "group_call:join"
    | "group_call:leave"
    | "group_call:offer"
    | "group_call:answer"
    | "group_call:ice"
    | "group_call:mute"
    | "group_call:kick"
    | "group_call:participant_joined"
    | "group_call:participant_left"
    | "group_call:participant_muted"
    | "group_call:kicked"
    | "group_call:room_created";
  roomId: string;
  fingerprint?: string;
  sdp?: string;
  candidate?: RTCIceCandidateInit;
  target?: "publish" | "subscribe";
  muted?: boolean;
  targetFp?: string;
  groupId?: string;
}

type SignalingHandler = (msg: GroupSignalingMessage) => void;

export class GroupCallSignaling {
  private roomId: string;
  private handlers = new Map<string, Set<SignalingHandler>>();
  private disposeWs: (() => void) | null = null;

  constructor(roomId: string) {
    this.roomId = roomId;
    this.disposeWs = novaWs.on("message", this.onWsMessage);
  }

  private onWsMessage = (data: Uint8Array) => {
    let msg: GroupSignalingMessage;
    try {
      const text = new TextDecoder().decode(data);
      const parsed = JSON.parse(text);
      if (!parsed.type?.startsWith("group_call:")) return;
      if (parsed.roomId !== this.roomId) return;
      msg = parsed as GroupSignalingMessage;
    } catch {
      return;
    }
    const set = this.handlers.get(msg.type);
    if (set) set.forEach((fn) => fn(msg));
  };

  private send(msg: GroupSignalingMessage): void {
    novaWs.sendText(JSON.stringify(msg));
  }

  sendJoin(groupId: string): void {
    this.send({ type: "group_call:join", roomId: this.roomId, groupId });
  }

  sendLeave(): void {
    this.send({ type: "group_call:leave", roomId: this.roomId });
  }

  sendOffer(sdp: RTCSessionDescriptionInit, target: "publish" | "subscribe"): void {
    this.send({ type: "group_call:offer", roomId: this.roomId, sdp: sdp.sdp ?? "", target });
  }

  sendAnswer(sdp: RTCSessionDescriptionInit, target: "publish" | "subscribe"): void {
    this.send({ type: "group_call:answer", roomId: this.roomId, sdp: sdp.sdp ?? "", target });
  }

  sendIce(candidate: RTCIceCandidate, target: "publish" | "subscribe"): void {
    this.send({ type: "group_call:ice", roomId: this.roomId, candidate: candidate.toJSON(), target });
  }

  sendMute(muted: boolean): void {
    this.send({ type: "group_call:mute", roomId: this.roomId, muted });
  }

  sendKick(targetFp: string): void {
    this.send({ type: "group_call:kick", roomId: this.roomId, targetFp });
  }

  onAnswer(cb: (sdp: RTCSessionDescriptionInit, target: "publish" | "subscribe") => void): () => void {
    return this.on("group_call:answer", (msg) => {
      cb({ type: "answer", sdp: msg.sdp }, msg.target ?? "publish");
    });
  }

  onOffer(cb: (sdp: RTCSessionDescriptionInit, target: "publish" | "subscribe") => void): () => void {
    return this.on("group_call:offer", (msg) => {
      cb({ type: "offer", sdp: msg.sdp }, msg.target ?? "subscribe");
    });
  }

  onIce(cb: (candidate: RTCIceCandidateInit, target: "publish" | "subscribe") => void): () => void {
    return this.on("group_call:ice", (msg) => {
      if (msg.candidate) cb(msg.candidate, msg.target ?? "publish");
    });
  }

  onParticipantJoined(cb: (fp: string) => void): () => void {
    return this.on("group_call:participant_joined", (msg) => {
      if (msg.fingerprint) cb(msg.fingerprint);
    });
  }

  onParticipantLeft(cb: (fp: string) => void): () => void {
    return this.on("group_call:participant_left", (msg) => {
      if (msg.fingerprint) cb(msg.fingerprint);
    });
  }

  onMute(cb: (fp: string, muted: boolean) => void): () => void {
    return this.on("group_call:participant_muted", (msg) => {
      if (msg.fingerprint) cb(msg.fingerprint, msg.muted ?? false);
    });
  }

  onKicked(cb: () => void): () => void {
    return this.on("group_call:kicked", () => cb());
  }

  private on(eventType: string, cb: SignalingHandler): () => void {
    if (!this.handlers.has(eventType)) {
      this.handlers.set(eventType, new Set());
    }
    const set = this.handlers.get(eventType)!;
    set.add(cb);
    return () => set.delete(cb);
  }

  dispose(): void {
    this.disposeWs?.();
    this.disposeWs = null;
    this.handlers.clear();
  }
}
