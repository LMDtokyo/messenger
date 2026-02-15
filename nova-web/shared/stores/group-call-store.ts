"use client";

import { create } from "zustand";
import { GroupAudioEngine } from "@shared/lib/group-audio-engine";
import { GroupCallSignaling } from "@shared/lib/group-call-signaling";
import { BandwidthEstimator } from "@shared/lib/bandwidth-estimator";
import { SpeakerDetector } from "@shared/lib/speaker-detector";
import type { QualityLevel, NetworkStats } from "@shared/lib/bandwidth-estimator";

export interface GroupParticipant {
  fingerprint: string;
  name: string;
  muted: boolean;
  amplitude: number;
  speaking: boolean;
}

export type GroupCallStatus = "idle" | "joining" | "active" | "reconnecting";

interface GroupCallState {
  status: GroupCallStatus;
  roomId: string | null;
  groupId: string | null;
  groupName: string | null;
  participants: GroupParticipant[];
  activeSpeaker: string | null;
  localMuted: boolean;
  quality: QualityLevel;
  networkStats: NetworkStats | null;
  elapsed: number;

  joinCall: (groupId: string, groupName: string, roomId: string) => Promise<void>;
  leaveCall: () => void;
  toggleMic: () => void;
  kickParticipant: (fp: string) => void;
}

let engine: GroupAudioEngine | null = null;
let signaling: GroupCallSignaling | null = null;
let estimator: BandwidthEstimator | null = null;
let detector: SpeakerDetector | null = null;
let elapsedTimer: ReturnType<typeof setInterval> | null = null;
let amplitudeRaf: number = 0;

const isDev = typeof process !== "undefined" && process.env?.NODE_ENV === "development";

function gcLog(msg: string, data?: Record<string, unknown>): void {
  if (!isDev) return;
  const parts = [`[GROUP-CALL] ${msg}`];
  if (data) parts.push(JSON.stringify(data));
  console.log(parts.join(" "));
}

function cleanupAll(): void {
  if (elapsedTimer) { clearInterval(elapsedTimer); elapsedTimer = null; }
  if (amplitudeRaf) { cancelAnimationFrame(amplitudeRaf); amplitudeRaf = 0; }
  detector?.dispose();
  detector = null;
  estimator?.stop();
  estimator = null;
  engine?.stop();
  engine = null;
  signaling?.dispose();
  signaling = null;
  gcLog("Cleanup complete");
}

function startElapsedTimer(): void {
  if (elapsedTimer) return;
  elapsedTimer = setInterval(() => {
    useGroupCallStore.setState((s) => ({ elapsed: s.elapsed + 1 }));
  }, 1000);
}

function startAmplitudeLoop(): void {
  const tick = () => {
    if (!engine) return;
    const remoteAmps = engine.getAllAmplitudes();
    const localAmp = engine.getLocalAmplitude();

    const participants = useGroupCallStore.getState().participants.map((p) => ({
      ...p,
      amplitude: remoteAmps.get(p.fingerprint) ?? 0,
    }));
    useGroupCallStore.setState({ participants });

    const allAmps = new Map(remoteAmps);
    allAmps.set("__local__", localAmp);
    detector?.update(remoteAmps);

    amplitudeRaf = requestAnimationFrame(tick);
  };
  amplitudeRaf = requestAnimationFrame(tick);
}

export const useGroupCallStore = create<GroupCallState>()((set, get) => ({
  status: "idle",
  roomId: null,
  groupId: null,
  groupName: null,
  participants: [],
  activeSpeaker: null,
  localMuted: false,
  quality: "hd",
  networkStats: null,
  elapsed: 0,

  async joinCall(groupId, groupName, roomId) {
    if (get().status !== "idle") return;
    gcLog("Joining group call", { groupId, roomId });

    set({
      status: "joining",
      roomId,
      groupId,
      groupName,
      elapsed: 0,
      quality: "hd",
      participants: [],
      activeSpeaker: null,
      localMuted: false,
    });

    engine = new GroupAudioEngine();
    signaling = new GroupCallSignaling(roomId);
    detector = new SpeakerDetector(500, 0.05, (fp) => {
      set({ activeSpeaker: fp });
    });

    signaling.onParticipantJoined((fp) => {
      gcLog("Participant joined", { fp });
      set((s) => ({
        participants: [...s.participants, {
          fingerprint: fp, name: fp.slice(0, 8), muted: false, amplitude: 0, speaking: false,
        }],
      }));
    });

    signaling.onParticipantLeft((fp) => {
      gcLog("Participant left", { fp });
      set((s) => ({
        participants: s.participants.filter((p) => p.fingerprint !== fp),
      }));
    });

    signaling.onMute((fp, muted) => {
      set((s) => ({
        participants: s.participants.map((p) =>
          p.fingerprint === fp ? { ...p, muted } : p
        ),
      }));
    });

    signaling.onKicked(() => {
      gcLog("Kicked from call");
      cleanupAll();
      set({
        status: "idle", roomId: null, groupId: null, groupName: null,
        participants: [], activeSpeaker: null, elapsed: 0,
      });
    });

    signaling.onAnswer(async (sdp, target) => {
      if (!engine) return;
      if (target === "publish") {
        await engine.handlePublishAnswer(sdp);
      }
    });

    signaling.onOffer(async (sdp, target) => {
      if (!engine || !signaling) return;
      if (target === "subscribe") {
        const answer = await engine.handleSubscribeOffer(sdp);
        signaling.sendAnswer(answer, "subscribe");
      }
    });

    signaling.onIce(async (candidate, target) => {
      if (!engine) return;
      if (target === "publish") {
        await engine.addPublishIceCandidate(candidate);
      } else {
        await engine.addSubscribeIceCandidate(candidate);
      }
    });

    await engine.start();

    engine.onPublishIceCandidate = (c) => signaling?.sendIce(c, "publish");
    engine.onSubscribeIceCandidate = (c) => signaling?.sendIce(c, "subscribe");

    engine.onPublishIceStateChange = (state) => {
      gcLog("Publish ICE", { state });
      if (state === "connected") {
        const s = get();
        if (s.status === "joining") {
          set({ status: "active" });
          startElapsedTimer();
          startAmplitudeLoop();
        }
      }
      if (state === "disconnected" || state === "failed") {
        set({ status: "reconnecting" });
      }
    };

    engine.onRemoteTrack = (fp) => {
      gcLog("Remote track received", { fp });
    };

    const offer = await engine.createPublishOffer();
    signaling.sendOffer(offer, "publish");
    signaling.sendJoin(groupId);

    const pc = engine.getPublishPC();
    if (pc) {
      estimator = new BandwidthEstimator(pc, {
        onQualityChange(level, stats) {
          gcLog("Quality change", { level, rtt: stats.rtt, loss: stats.packetLoss });
          set({ quality: level, networkStats: stats });
          engine?.setQuality(level);
        },
      });
      estimator.start();
    }
  },

  leaveCall() {
    gcLog("Leaving group call");
    signaling?.sendLeave();
    cleanupAll();
    set({
      status: "idle", roomId: null, groupId: null, groupName: null,
      participants: [], activeSpeaker: null, elapsed: 0, localMuted: false,
      quality: "hd", networkStats: null,
    });
  },

  toggleMic() {
    if (!engine) return;
    const muted = engine.toggleMute();
    set({ localMuted: muted });
    signaling?.sendMute(muted);
  },

  kickParticipant(fp) {
    gcLog("Kicking participant", { fp });
    signaling?.sendKick(fp);
  },
}));
