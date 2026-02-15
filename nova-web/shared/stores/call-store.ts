"use client";

import { create } from "zustand";
import { AudioEngine } from "@shared/lib/audio-engine";
import { BandwidthEstimator } from "@shared/lib/bandwidth-estimator";
import { CallSignaling } from "@shared/lib/call-signaling";
import { CallTones } from "@shared/lib/call-tones";
import { registerCallHandlers } from "@shared/lib/call-dispatch";
import { useChatStore } from "./chat-store";
import { useAuthStore } from "./auth-store";
import type { QualityLevel, NetworkStats } from "@shared/lib/bandwidth-estimator";
import type { CallEvent } from "@entities/message/types";

export type CallStatus = "idle" | "ringing" | "connecting" | "active" | "reconnecting";

export interface Participant {
  fingerprint: string;
  name: string;
  muted: boolean;
}

interface CallState {
  status: CallStatus;
  chatId: string | null;
  remoteFp: string | null;
  remoteName: string | null;
  isVideo: boolean;
  isMuted: boolean;
  elapsed: number;
  quality: QualityLevel;
  networkStats: NetworkStats | null;
  amplitude: number;
  incomingMedia: "voice" | "video" | null;
  iceGathering: boolean;

  startCall: (chatId: string, fp: string, name: string, video: boolean) => Promise<void>;
  acceptCall: () => Promise<void>;
  rejectCall: () => void;
  endCall: () => void;
  toggleMic: () => void;
  setAmplitude: (value: number) => void;
}

let engine: AudioEngine | null = null;
let estimator: BandwidthEstimator | null = null;
let signaling: CallSignaling | null = null;
let elapsedTimer: ReturnType<typeof setInterval> | null = null;
let amplitudeRaf: number = 0;
let relayTimer: ReturnType<typeof setTimeout> | null = null;
let beforeUnloadHandler: (() => void) | null = null;

const tones = new CallTones();
let callDirection: "outgoing" | "incoming" = "outgoing";
let callMedia: "voice" | "video" = "voice";
let callStartedAt: number = 0;
let wasConnected = false;
let pendingSdp: string | null = null;

function voipLog(msg: string, data?: Record<string, unknown>): void {
  const parts = [`[VOIP] ${msg}`];
  if (data) parts.push(JSON.stringify(data));
  console.log(parts.join(" "));
}

function insertCallEvent(endReason: CallEvent["endReason"]): void {
  const state = useCallStore.getState();
  const chatId = state.chatId;
  const myFp = useAuthStore.getState().fingerprint;
  if (!chatId || !myFp) return;

  const duration = wasConnected ? Math.max(state.elapsed, 1) : undefined;
  const senderFp = callDirection === "outgoing" ? myFp : (state.remoteFp ?? myFp);

  useChatStore.getState().insertCallEvent(chatId, senderFp, {
    direction: callDirection,
    media: callMedia,
    duration,
    endReason,
  });
}

function cleanupAll(): void {
  if (beforeUnloadHandler) {
    window.removeEventListener("beforeunload", beforeUnloadHandler);
    beforeUnloadHandler = null;
  }
  if (elapsedTimer) { clearInterval(elapsedTimer); elapsedTimer = null; }
  if (amplitudeRaf) { cancelAnimationFrame(amplitudeRaf); amplitudeRaf = 0; }
  if (relayTimer) { clearTimeout(relayTimer); relayTimer = null; }
  tones.stop();
  estimator?.stop();
  estimator = null;
  engine?.stop();
  engine = null;
  signaling?.dispose();
  signaling = null;
  wasConnected = false;
  pendingSdp = null;
  voipLog("Cleanup complete");
}

function startElapsedTimer(): void {
  if (elapsedTimer) return;
  elapsedTimer = setInterval(() => {
    useCallStore.setState((s) => ({ elapsed: s.elapsed + 1 }));
  }, 1000);
}

function startAmplitudeLoop(): void {
  const tick = () => {
    if (!engine) return;
    engine.checkSilence();
    useCallStore.setState({ amplitude: engine.getAmplitude() });
    amplitudeRaf = requestAnimationFrame(tick);
  };
  amplitudeRaf = requestAnimationFrame(tick);
}

async function initEngine(chatId: string): Promise<void> {
  engine = new AudioEngine();
  if (!signaling || signaling.chatId !== chatId) {
    signaling?.dispose();
    signaling = new CallSignaling(chatId);
  }

  engine.onIceCandidate = (candidate) => {
    voipLog("Sending ICE candidate", {
      type: candidate.type,
      protocol: candidate.protocol,
      address: candidate.address,
    });
    signaling?.sendIceCandidate(candidate);
  };
  engine.onIceConnectionStateChange = (state) => {
    voipLog("ICE connection", { state });
    if (state === "disconnected" || state === "failed") {
      useCallStore.setState({ status: "reconnecting" });
      if (state === "failed" && engine && signaling) {
        voipLog("ICE failed, attempting restart");
        engine.restartIce().then((offer) => {
          if (offer) signaling?.sendIceRestart(offer);
        });
      }
    }
    if (state === "connected") {
      if (relayTimer) { clearTimeout(relayTimer); relayTimer = null; }
      const s = useCallStore.getState();
      if (s.status === "reconnecting" || s.status === "connecting") {
        tones.stop();
        tones.play("connected");
        wasConnected = true;
        callStartedAt = Date.now();
        useCallStore.setState({ status: "active", iceGathering: false });
        startElapsedTimer();
        startAmplitudeLoop();
      }
    }
  };

  engine.onIceGatheringStateChange = (state) => {
    voipLog("ICE gathering", { state });
    useCallStore.setState({ iceGathering: state === "gathering" });
  };

  signaling.onIceCandidate((candidate) => {
    voipLog("Received remote ICE candidate", {
      candidate: candidate.candidate?.substring(0, 80),
    });
    engine?.addIceCandidate(candidate);
  });
  signaling.onIceRestart(async (sdp) => {
    if (!engine) return;
    voipLog("Received ICE restart offer");
    const answer = await engine.handleOffer(sdp);
    signaling?.sendAnswer(answer);
  });
  signaling.onEnd(() => {
    voipLog("Received call:end from remote");
    useCallStore.getState().endCall();
  });

  await engine.start();

  relayTimer = setTimeout(() => {
    const pc = engine?.getPeerConnection();
    if (pc && pc.iceConnectionState !== "connected" && pc.iceConnectionState !== "completed") {
      voipLog("Relay fallback: P2P not connected after 3s");
    }
    relayTimer = null;
  }, 3000);

  const pc = engine.getPeerConnection();
  if (pc) {
    estimator = new BandwidthEstimator(pc, {
      onQualityChange(level, stats) {
        voipLog("Quality change", { level, rtt: stats.rtt, loss: stats.packetLoss });
        useCallStore.setState({ quality: level, networkStats: stats });
        engine?.setQuality(level);
      },
    });
    estimator.start();
  }

  beforeUnloadHandler = () => {
    signaling?.sendEnd();
    engine?.stop();
  };
  window.addEventListener("beforeunload", beforeUnloadHandler);
}

export const useCallStore = create<CallState>()((set, get) => ({
  status: "idle",
  chatId: null,
  remoteFp: null,
  remoteName: null,
  isVideo: false,
  isMuted: false,
  elapsed: 0,
  quality: "hd",
  networkStats: null,
  amplitude: 0,
  incomingMedia: null,
  iceGathering: false,

  async startCall(chatId, fp, name, video) {
    if (get().status !== "idle") return;
    voipLog("Starting call", { chatId, video });
    callDirection = "outgoing";
    callMedia = video ? "video" : "voice";
    wasConnected = false;

    set({
      status: "connecting", chatId, remoteFp: fp, remoteName: name,
      isVideo: video, elapsed: 0, quality: "hd", iceGathering: false,
    });

    try {
      await initEngine(chatId);
      const offer = await engine!.createOffer();
      signaling!.sendOffer(offer, video ? "video" : "voice");
    } catch (err) {
      voipLog("startCall failed", { error: String(err) });
      tones.stop();
      insertCallEvent("failed");
      cleanupAll();
      set({ status: "idle", chatId: null, remoteFp: null, remoteName: null });
      return;
    }

    tones.play("ringback");

    signaling!.onAnswer(async (answer) => {
      voipLog("Received call:answer from remote");
      tones.stop();
      await engine!.handleAnswer(answer);
    });

    signaling!.onReject(() => {
      voipLog("Received call:reject from remote");
      tones.stop();
      tones.play("ended");
      insertCallEvent("rejected");
      setTimeout(() => {
        cleanupAll();
        set({ status: "idle", chatId: null, remoteFp: null, remoteName: null });
      }, 500);
    });

    signaling!.onBusy(() => {
      tones.stop();
      tones.play("busy");
      insertCallEvent("busy");
      setTimeout(() => {
        cleanupAll();
        set({ status: "idle", chatId: null, remoteFp: null, remoteName: null });
      }, 2000);
    });
  },

  async acceptCall() {
    const { chatId, status } = get();
    if (status !== "ringing" || !chatId) return;
    voipLog("Accepting call", { hasPendingSdp: !!pendingSdp });
    tones.stop();
    set({ status: "connecting" });

    const sdpToUse = pendingSdp;
    pendingSdp = null;

    try {
      await initEngine(chatId);
    } catch (err) {
      voipLog("acceptCall failed", { error: String(err) });
      insertCallEvent("failed");
      cleanupAll();
      set({ status: "idle", chatId: null, remoteFp: null, remoteName: null, incomingMedia: null });
      return;
    }

    if (sdpToUse) {
      voipLog("Using buffered SDP offer");
      const answer = await engine!.handleOffer({ type: "offer", sdp: sdpToUse });
      signaling!.sendAnswer(answer);
    } else {
      signaling!.onOffer(async (sdp) => {
        voipLog("Received SDP offer via signaling");
        const answer = await engine!.handleOffer(sdp);
        signaling!.sendAnswer(answer);
      });
    }
  },

  rejectCall() {
    voipLog("Rejecting call");
    tones.stop();
    insertCallEvent(callDirection === "incoming" ? "rejected" : "cancelled");
    const { chatId } = get();
    if (chatId && signaling) signaling.sendReject();
    cleanupAll();
    set({ status: "idle", chatId: null, remoteFp: null, remoteName: null, incomingMedia: null, iceGathering: false });
  },

  endCall() {
    voipLog("Ending call");
    const reason: CallEvent["endReason"] = wasConnected ? "completed" : "cancelled";
    tones.stop();
    if (wasConnected) tones.play("ended");
    insertCallEvent(reason);

    signaling?.sendEnd();
    const eng = engine;
    engine = null;
    if (elapsedTimer) { clearInterval(elapsedTimer); elapsedTimer = null; }
    if (amplitudeRaf) { cancelAnimationFrame(amplitudeRaf); amplitudeRaf = 0; }
    if (relayTimer) { clearTimeout(relayTimer); relayTimer = null; }
    estimator?.stop();
    estimator = null;
    signaling?.dispose();
    signaling = null;
    wasConnected = false;
    set({
      status: "idle", chatId: null, remoteFp: null, remoteName: null,
      elapsed: 0, amplitude: 0, networkStats: null, quality: "hd",
      isMuted: false, incomingMedia: null, iceGathering: false,
    });
    eng?.fadeOutAndStop().catch(() => {});
  },

  toggleMic() {
    if (!engine) return;
    const muted = engine.toggleMute();
    set({ isMuted: muted });
  },

  setAmplitude(value) {
    set({ amplitude: value });
  },
}));

export function handleIncomingCall(chatId: string, fp: string, name: string, media: "voice" | "video", sdp?: string): void {
  const { status } = useCallStore.getState();
  if (status !== "idle") {
    const sig = new CallSignaling(chatId);
    sig.sendBusy();
    sig.dispose();
    return;
  }
  voipLog("Incoming call", { chatId, media, hasSdp: !!sdp });
  callDirection = "incoming";
  callMedia = media;
  wasConnected = false;
  pendingSdp = sdp ?? null;
  signaling = new CallSignaling(chatId);
  tones.play("incoming");
  useCallStore.setState({
    status: "ringing",
    chatId,
    remoteFp: fp,
    remoteName: name,
    isVideo: media === "video",
    incomingMedia: media,
    elapsed: 0,
  });
}

export function handleMissedCall(chatId: string, fp: string, media: "voice" | "video"): void {
  tones.stop();
  useChatStore.getState().insertCallEvent(chatId, fp, {
    direction: "incoming",
    media,
    endReason: "missed",
  });
}

registerCallHandlers(handleIncomingCall, handleMissedCall);
