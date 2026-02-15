"use client";

import type { QualityLevel } from "./bandwidth-estimator";
import { ICE_SERVERS } from "@shared/config/ice";

const QUALITY_PARAMS: Record<QualityLevel, { bitrate: number; fec: boolean }> = {
  hd:      { bitrate: 64000, fec: false },
  normal:  { bitrate: 24000, fec: true },
  economy: { bitrate: 12000, fec: true },
};

const VAD_THRESHOLD_DB = -50;
const VAD_ATTACK_MS = 10;
const VAD_RELEASE_MS = 200;

interface RemoteTrackState {
  analyser: AnalyserNode;
  source: MediaStreamAudioSourceNode;
  timeDomain: Float32Array<ArrayBuffer>;
}

export class GroupAudioEngine {
  private audioCtx: AudioContext | null = null;
  private publishPC: RTCPeerConnection | null = null;
  private subscribePC: RTCPeerConnection | null = null;
  private localStream: MediaStream | null = null;
  private analyser: AnalyserNode | null = null;
  private eqLow: BiquadFilterNode | null = null;
  private eqMid: BiquadFilterNode | null = null;
  private eqHigh: BiquadFilterNode | null = null;
  private gainNode: GainNode | null = null;
  private timeDomainData: Float32Array<ArrayBuffer> | null = null;
  private remotes = new Map<string, RemoteTrackState>();
  private muted = false;
  private vadActive = true;
  private vadReleaseTimer: ReturnType<typeof setTimeout> | null = null;

  onPublishIceCandidate: ((candidate: RTCIceCandidate) => void) | null = null;
  onSubscribeIceCandidate: ((candidate: RTCIceCandidate) => void) | null = null;
  onPublishIceStateChange: ((state: RTCIceConnectionState) => void) | null = null;
  onSubscribeIceStateChange: ((state: RTCIceConnectionState) => void) | null = null;
  onRemoteTrack: ((fp: string, track: MediaStreamTrack) => void) | null = null;
  onVoiceActivity: ((active: boolean) => void) | null = null;

  async start(): Promise<void> {
    this.audioCtx = new AudioContext({ sampleRate: 48000 });
    this.localStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        sampleRate: 48000,
        channelCount: 1,
      },
    });

    const source = this.audioCtx.createMediaStreamSource(this.localStream);
    this.setupEQ();
    this.analyser = this.audioCtx.createAnalyser();
    this.analyser.fftSize = 256;
    this.analyser.smoothingTimeConstant = 0.8;
    this.timeDomainData = new Float32Array(this.analyser.fftSize);
    this.gainNode = this.audioCtx.createGain();
    this.gainNode.gain.value = 1.0;

    const dest = this.audioCtx.createMediaStreamDestination();
    source.connect(this.eqLow!);
    this.eqLow!.connect(this.eqMid!);
    this.eqMid!.connect(this.eqHigh!);
    this.eqHigh!.connect(this.analyser);
    this.analyser.connect(this.gainNode);
    this.gainNode.connect(dest);

    this.publishPC = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    for (const track of dest.stream.getTracks()) {
      this.publishPC.addTrack(track, dest.stream);
    }
    this.publishPC.onicecandidate = (e) => {
      if (e.candidate) this.onPublishIceCandidate?.(e.candidate);
    };
    this.publishPC.oniceconnectionstatechange = () => {
      if (this.publishPC) this.onPublishIceStateChange?.(this.publishPC.iceConnectionState);
    };

    this.subscribePC = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    this.subscribePC.onicecandidate = (e) => {
      if (e.candidate) this.onSubscribeIceCandidate?.(e.candidate);
    };
    this.subscribePC.oniceconnectionstatechange = () => {
      if (this.subscribePC) this.onSubscribeIceStateChange?.(this.subscribePC.iceConnectionState);
    };
    this.subscribePC.ontrack = (e) => this.handleRemoteTrack(e);

    await this.applyOpusConstraints(this.publishPC);
  }

  async createPublishOffer(): Promise<RTCSessionDescriptionInit> {
    if (!this.publishPC) throw new Error("Engine not started");
    const offer = await this.publishPC.createOffer();
    offer.sdp = this.mungeOpusSdp(offer.sdp ?? "");
    await this.publishPC.setLocalDescription(offer);
    return offer;
  }

  async handlePublishAnswer(answer: RTCSessionDescriptionInit): Promise<void> {
    if (!this.publishPC) return;
    await this.publishPC.setRemoteDescription(new RTCSessionDescription(answer));
  }

  async handleSubscribeOffer(offer: RTCSessionDescriptionInit): Promise<RTCSessionDescriptionInit> {
    if (!this.subscribePC) throw new Error("Engine not started");
    await this.subscribePC.setRemoteDescription(new RTCSessionDescription(offer));
    const answer = await this.subscribePC.createAnswer();
    answer.sdp = this.mungeOpusSdp(answer.sdp ?? "");
    await this.subscribePC.setLocalDescription(answer);
    return answer;
  }

  async addPublishIceCandidate(candidate: RTCIceCandidateInit): Promise<void> {
    await this.publishPC?.addIceCandidate(new RTCIceCandidate(candidate));
  }

  async addSubscribeIceCandidate(candidate: RTCIceCandidateInit): Promise<void> {
    await this.subscribePC?.addIceCandidate(new RTCIceCandidate(candidate));
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.localStream) {
      for (const track of this.localStream.getAudioTracks()) {
        track.enabled = !this.muted;
      }
    }
    return this.muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  getLocalAmplitude(): number {
    if (!this.analyser || !this.timeDomainData) return 0;
    this.analyser.getFloatTimeDomainData(this.timeDomainData);
    let sum = 0;
    for (let i = 0; i < this.timeDomainData.length; i++) {
      sum += this.timeDomainData[i] * this.timeDomainData[i];
    }
    return Math.min(1, Math.sqrt(sum / this.timeDomainData.length) * 5);
  }

  getLocalAmplitudeDb(): number {
    if (!this.analyser || !this.timeDomainData) return -Infinity;
    this.analyser.getFloatTimeDomainData(this.timeDomainData);
    let sum = 0;
    for (let i = 0; i < this.timeDomainData.length; i++) {
      sum += this.timeDomainData[i] * this.timeDomainData[i];
    }
    const rms = Math.sqrt(sum / this.timeDomainData.length);
    if (rms < 1e-10) return -Infinity;
    return 20 * Math.log10(rms);
  }

  updateVad(): void {
    if (!this.audioCtx || !this.gainNode) return;
    const db = this.getLocalAmplitudeDb();

    if (db < VAD_THRESHOLD_DB) {
      if (this.vadActive && !this.vadReleaseTimer) {
        this.vadReleaseTimer = setTimeout(() => {
          this.vadActive = false;
          this.vadReleaseTimer = null;
          this.rampGain(0, VAD_ATTACK_MS);
          this.onVoiceActivity?.(false);
        }, VAD_RELEASE_MS);
      }
    } else {
      if (this.vadReleaseTimer) {
        clearTimeout(this.vadReleaseTimer);
        this.vadReleaseTimer = null;
      }
      if (!this.vadActive) {
        this.vadActive = true;
        this.rampGain(this.muted ? 0 : 1, VAD_ATTACK_MS);
        this.onVoiceActivity?.(true);
      }
    }
  }

  isVoiceActive(): boolean {
    return this.vadActive;
  }

  getRemoteAmplitude(fp: string): number {
    const remote = this.remotes.get(fp);
    if (!remote) return 0;
    remote.analyser.getFloatTimeDomainData(remote.timeDomain);
    let sum = 0;
    for (let i = 0; i < remote.timeDomain.length; i++) {
      sum += remote.timeDomain[i] * remote.timeDomain[i];
    }
    return Math.min(1, Math.sqrt(sum / remote.timeDomain.length) * 5);
  }

  getAllAmplitudes(): Map<string, number> {
    const result = new Map<string, number>();
    for (const [fp] of this.remotes) {
      result.set(fp, this.getRemoteAmplitude(fp));
    }
    return result;
  }

  setQuality(level: QualityLevel): void {
    if (this.publishPC) {
      const params = QUALITY_PARAMS[level];
      this.applyBitrate(this.publishPC, params.bitrate);
    }
  }

  getPublishPC(): RTCPeerConnection | null {
    return this.publishPC;
  }

  stop(): void {
    if (this.vadReleaseTimer) {
      clearTimeout(this.vadReleaseTimer);
      this.vadReleaseTimer = null;
    }
    if (this.localStream) {
      for (const track of this.localStream.getTracks()) track.stop();
      this.localStream = null;
    }
    for (const [, remote] of this.remotes) {
      remote.source.disconnect();
      remote.analyser.disconnect();
    }
    this.remotes.clear();
    this.publishPC?.close();
    this.publishPC = null;
    this.subscribePC?.close();
    this.subscribePC = null;
    this.audioCtx?.close();
    this.audioCtx = null;
    this.analyser = null;
    this.eqLow = null;
    this.eqMid = null;
    this.eqHigh = null;
    this.gainNode = null;
    this.timeDomainData = null;
  }

  private rampGain(target: number, ms: number): void {
    if (!this.gainNode || !this.audioCtx) return;
    const now = this.audioCtx.currentTime;
    this.gainNode.gain.cancelScheduledValues(now);
    this.gainNode.gain.setValueAtTime(this.gainNode.gain.value, now);
    this.gainNode.gain.linearRampToValueAtTime(target, now + ms / 1000);
  }

  private handleRemoteTrack(event: RTCTrackEvent): void {
    if (!this.audioCtx) return;
    const stream = event.streams[0];
    if (!stream) return;

    const mid = event.transceiver?.mid;
    const fp = mid ? this.extractFpFromMid(mid) : stream.id;

    const source = this.audioCtx.createMediaStreamSource(stream);
    const analyser = this.audioCtx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.8;
    source.connect(analyser);
    analyser.connect(this.audioCtx.destination);

    this.remotes.set(fp, {
      analyser,
      source,
      timeDomain: new Float32Array(analyser.fftSize),
    });

    this.onRemoteTrack?.(fp, event.track);
  }

  private extractFpFromMid(mid: string): string {
    const parts = mid.split("-");
    return parts.length > 1 ? parts.slice(1).join("-") : mid;
  }

  private setupEQ(): void {
    const ctx = this.audioCtx!;
    this.eqLow = ctx.createBiquadFilter();
    this.eqLow.type = "lowshelf";
    this.eqLow.frequency.value = 200;
    this.eqLow.gain.value = 2.1;

    this.eqMid = ctx.createBiquadFilter();
    this.eqMid.type = "peaking";
    this.eqMid.frequency.value = 2500;
    this.eqMid.Q.value = 1.2;
    this.eqMid.gain.value = 1.05;

    this.eqHigh = ctx.createBiquadFilter();
    this.eqHigh.type = "highshelf";
    this.eqHigh.frequency.value = 8000;
    this.eqHigh.gain.value = -1.4;
  }

  private async applyOpusConstraints(pc: RTCPeerConnection): Promise<void> {
    for (const sender of pc.getSenders()) {
      if (sender.track?.kind !== "audio") continue;
      const params = sender.getParameters();
      if (params.encodings.length === 0) params.encodings = [{}];
      for (const enc of params.encodings) {
        enc.maxBitrate = 64000;
      }
      try {
        await sender.setParameters(params);
      } catch {
        // Some browsers don't support all params
      }
    }
  }

  private applyBitrate(pc: RTCPeerConnection, bitrate: number): void {
    for (const sender of pc.getSenders()) {
      if (sender.track?.kind !== "audio") continue;
      const params = sender.getParameters();
      if (params.encodings.length === 0) params.encodings = [{}];
      for (const enc of params.encodings) {
        enc.maxBitrate = bitrate;
      }
      sender.setParameters(params).catch(() => {});
    }
  }

  private mungeOpusSdp(sdp: string): string {
    const fmtpExtra = [
      "maxaveragebitrate=64000",
      "useinbandfec=1",
      "usedtx=1",
      "stereo=0",
      "maxplaybackrate=48000",
      "ptime=20",
      "maxptime=60",
    ].join(";");

    return sdp.replace(/(a=fmtp:111 )(.*)/g, `$1$2;${fmtpExtra}`);
  }
}
