"use client";

import type { QualityLevel } from "./bandwidth-estimator";
import { ICE_SERVERS } from "@shared/config/ice";

export interface AudioEngineConfig {
  opusBitrate: "auto" | number;
  opusComplexity: number;
  opusFec: boolean;
  opusPacketLoss: number;
  eqWarmth: number;
}

const DEFAULT_CONFIG: AudioEngineConfig = {
  opusBitrate: "auto",
  opusComplexity: 10,
  opusFec: true,
  opusPacketLoss: 30,
  eqWarmth: 0.7,
};

const COMFORT_NOISE_DURATION = 2;
const COMFORT_NOISE_GAIN = 0.003;
const SILENCE_THRESHOLD = 0.01;
const SILENCE_DELAY_MS = 300;
const COMFORT_FADE_MS = 100;
const VAD_THRESHOLD_DB = -50;
const VAD_ATTACK_MS = 10;
const VAD_RELEASE_MS = 200;

export class AudioEngine {
  private pc: RTCPeerConnection | null = null;
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private eqLow: BiquadFilterNode | null = null;
  private eqMid: BiquadFilterNode | null = null;
  private eqHigh: BiquadFilterNode | null = null;
  private gainNode: GainNode | null = null;
  private localStream: MediaStream | null = null;
  private comfortGain: GainNode | null = null;
  private comfortSource: AudioBufferSourceNode | null = null;
  private silenceTimer: ReturnType<typeof setTimeout> | null = null;
  private comfortActive = false;
  private config: AudioEngineConfig;
  private muted = false;
  private vadActive = true;
  private vadReleaseTimer: ReturnType<typeof setTimeout> | null = null;
  private frequencyData: Float32Array<ArrayBuffer> | null = null;
  private timeDomainData: Float32Array<ArrayBuffer> | null = null;
  private remoteDescSet = false;
  private iceCandidateQueue: RTCIceCandidateInit[] = [];

  onTrack: ((event: RTCTrackEvent) => void) | null = null;
  onIceCandidate: ((candidate: RTCIceCandidate) => void) | null = null;
  onIceConnectionStateChange: ((state: RTCIceConnectionState) => void) | null = null;
  onIceGatheringStateChange: ((state: RTCIceGatheringState) => void) | null = null;
  onVoiceActivity: ((active: boolean) => void) | null = null;

  constructor(config?: Partial<AudioEngineConfig>) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  getPeerConnection(): RTCPeerConnection | null {
    return this.pc;
  }

  async start(): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("Микрофон недоступен. Требуется HTTPS или localhost.");
    }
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
    const analyser = this.audioCtx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.8;
    this.analyser = analyser;
    this.frequencyData = new Float32Array(analyser.frequencyBinCount);
    this.timeDomainData = new Float32Array(analyser.fftSize);
    const gain = this.audioCtx.createGain();
    gain.gain.value = 1.0;
    this.gainNode = gain;

    const dest = this.audioCtx.createMediaStreamDestination();
    source.connect(this.eqLow!);
    this.eqLow!.connect(this.eqMid!);
    this.eqMid!.connect(this.eqHigh!);
    this.eqHigh!.connect(analyser);
    analyser.connect(gain);
    gain.connect(dest);

    this.prepareComfortNoise();

    this.pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    for (const track of dest.stream.getTracks()) {
      this.pc.addTrack(track, dest.stream);
    }

    this.pc.ontrack = (e) => this.handleRemoteTrack(e);
    this.pc.onicecandidate = (e) => {
      if (e.candidate) this.onIceCandidate?.(e.candidate);
    };
    this.pc.oniceconnectionstatechange = () => {
      if (this.pc) this.onIceConnectionStateChange?.(this.pc.iceConnectionState);
    };
    this.pc.onicegatheringstatechange = () => {
      if (this.pc) this.onIceGatheringStateChange?.(this.pc.iceGatheringState);
    };

    await this.applyOpusConstraints();
  }

  async createOffer(): Promise<RTCSessionDescriptionInit> {
    if (!this.pc) throw new Error("Engine not started");
    const offer = await this.pc.createOffer();
    offer.sdp = this.mungeOpusSdp(offer.sdp ?? "");
    await this.pc.setLocalDescription(offer);
    return offer;
  }

  async handleOffer(offer: RTCSessionDescriptionInit): Promise<RTCSessionDescriptionInit> {
    if (!this.pc) throw new Error("Engine not started");
    await this.pc.setRemoteDescription(new RTCSessionDescription(offer));
    this.remoteDescSet = true;
    await this.flushIceCandidateQueue();
    const answer = await this.pc.createAnswer();
    answer.sdp = this.mungeOpusSdp(answer.sdp ?? "");
    await this.pc.setLocalDescription(answer);
    return answer;
  }

  async handleAnswer(answer: RTCSessionDescriptionInit): Promise<void> {
    if (!this.pc) throw new Error("Engine not started");
    await this.pc.setRemoteDescription(new RTCSessionDescription(answer));
    this.remoteDescSet = true;
    await this.flushIceCandidateQueue();
  }

  async addIceCandidate(candidate: RTCIceCandidateInit): Promise<void> {
    if (!this.pc) return;
    if (!this.remoteDescSet) {
      console.log("[VOIP] Queuing ICE candidate (remoteDesc not set yet), queue size:", this.iceCandidateQueue.length + 1);
      this.iceCandidateQueue.push(candidate);
      return;
    }
    await this.pc.addIceCandidate(new RTCIceCandidate(candidate));
  }

  private async flushIceCandidateQueue(): Promise<void> {
    if (!this.pc) return;
    const queued = this.iceCandidateQueue.splice(0);
    if (queued.length > 0) {
      console.log("[VOIP] Flushing", queued.length, "queued ICE candidates");
    }
    for (const candidate of queued) {
      await this.pc.addIceCandidate(new RTCIceCandidate(candidate));
    }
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

  setQuality(level: QualityLevel): void {
    const params = QUALITY_PARAMS[level];
    this.config.opusBitrate = params.bitrate;
    this.config.opusFec = params.fec;
    this.applyOpusConstraints();
  }

  setWarmth(level: number): void {
    this.config.eqWarmth = Math.max(0, Math.min(1, level));
    if (this.eqLow) this.eqLow.gain.value = 3 * this.config.eqWarmth;
    if (this.eqMid) this.eqMid.gain.value = 1.5 * this.config.eqWarmth;
    if (this.eqHigh) this.eqHigh.gain.value = -2 * this.config.eqWarmth;
  }

  getAnalyserNode(): AnalyserNode | null {
    return this.analyser;
  }

  getFrequencyData(): Float32Array {
    if (!this.analyser || !this.frequencyData) return new Float32Array(0);
    this.analyser.getFloatFrequencyData(this.frequencyData);
    return this.frequencyData;
  }

  getAmplitude(): number {
    if (!this.analyser || !this.timeDomainData) return 0;
    this.analyser.getFloatTimeDomainData(this.timeDomainData);
    let sum = 0;
    for (let i = 0; i < this.timeDomainData.length; i++) {
      sum += this.timeDomainData[i] * this.timeDomainData[i];
    }
    const rms = Math.sqrt(sum / this.timeDomainData.length);
    return Math.min(1, rms * 5);
  }

  getAmplitudeDb(): number {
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

  checkSilence(): void {
    if (!this.analyser || !this.timeDomainData || !this.audioCtx) return;
    this.analyser.getFloatTimeDomainData(this.timeDomainData);
    let sum = 0;
    for (let i = 0; i < this.timeDomainData.length; i++) {
      sum += this.timeDomainData[i] * this.timeDomainData[i];
    }
    const rms = Math.sqrt(sum / this.timeDomainData.length);
    const db = rms > 1e-10 ? 20 * Math.log10(rms) : -Infinity;
    const amp = Math.min(1, rms * 5);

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

    if (amp < SILENCE_THRESHOLD) {
      if (!this.silenceTimer && !this.comfortActive) {
        this.silenceTimer = setTimeout(() => this.startComfortNoise(), SILENCE_DELAY_MS);
      }
    } else {
      if (this.silenceTimer) {
        clearTimeout(this.silenceTimer);
        this.silenceTimer = null;
      }
      if (this.comfortActive) this.stopComfortNoise();
    }
  }

  isVoiceActive(): boolean {
    return this.vadActive;
  }

  getIceGatheringState(): RTCIceGatheringState | null {
    return this.pc?.iceGatheringState ?? null;
  }

  async fadeOutAndStop(durationMs = 500): Promise<void> {
    if (this.gainNode && this.audioCtx) {
      const now = this.audioCtx.currentTime;
      this.gainNode.gain.cancelScheduledValues(now);
      this.gainNode.gain.setValueAtTime(this.gainNode.gain.value, now);
      this.gainNode.gain.linearRampToValueAtTime(0, now + durationMs / 1000);
      await new Promise((r) => setTimeout(r, durationMs));
    }
    this.stop();
  }

  async restartIce(): Promise<RTCSessionDescriptionInit | null> {
    if (!this.pc) return null;
    const offer = await this.pc.createOffer({ iceRestart: true });
    offer.sdp = this.mungeOpusSdp(offer.sdp ?? "");
    await this.pc.setLocalDescription(offer);
    return offer;
  }

  stop(): void {
    this.stopComfortNoise();
    if (this.silenceTimer) {
      clearTimeout(this.silenceTimer);
      this.silenceTimer = null;
    }
    if (this.vadReleaseTimer) {
      clearTimeout(this.vadReleaseTimer);
      this.vadReleaseTimer = null;
    }
    if (this.localStream) {
      for (const track of this.localStream.getTracks()) track.stop();
      this.localStream = null;
    }
    this.pc?.close();
    this.pc = null;
    this.audioCtx?.close();
    this.audioCtx = null;
    this.analyser = null;
    this.eqLow = null;
    this.eqMid = null;
    this.eqHigh = null;
    this.gainNode = null;
    this.frequencyData = null;
    this.timeDomainData = null;
    this.remoteDescSet = false;
    this.iceCandidateQueue.length = 0;
  }

  private rampGain(target: number, ms: number): void {
    if (!this.gainNode || !this.audioCtx) return;
    const now = this.audioCtx.currentTime;
    this.gainNode.gain.cancelScheduledValues(now);
    this.gainNode.gain.setValueAtTime(this.gainNode.gain.value, now);
    this.gainNode.gain.linearRampToValueAtTime(target, now + ms / 1000);
  }

  private setupEQ(): void {
    const ctx = this.audioCtx!;
    const w = this.config.eqWarmth;

    this.eqLow = ctx.createBiquadFilter();
    this.eqLow.type = "lowshelf";
    this.eqLow.frequency.value = 200;
    this.eqLow.gain.value = 3 * w;

    this.eqMid = ctx.createBiquadFilter();
    this.eqMid.type = "peaking";
    this.eqMid.frequency.value = 2500;
    this.eqMid.Q.value = 1.2;
    this.eqMid.gain.value = 1.5 * w;

    this.eqHigh = ctx.createBiquadFilter();
    this.eqHigh.type = "highshelf";
    this.eqHigh.frequency.value = 8000;
    this.eqHigh.gain.value = -2 * w;
  }

  private prepareComfortNoise(): void {
    const ctx = this.audioCtx!;
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * COMFORT_NOISE_DURATION;
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.5;
    }

    this.comfortGain = ctx.createGain();
    this.comfortGain.gain.value = 0;
    this.comfortGain.connect(ctx.destination);

    this.comfortSource = ctx.createBufferSource();
    this.comfortSource.buffer = buffer;
    this.comfortSource.loop = true;
    this.comfortSource.connect(this.comfortGain);
    this.comfortSource.start();
  }

  private startComfortNoise(): void {
    if (!this.comfortGain || !this.audioCtx) return;
    this.comfortActive = true;
    const now = this.audioCtx.currentTime;
    this.comfortGain.gain.cancelScheduledValues(now);
    this.comfortGain.gain.setValueAtTime(this.comfortGain.gain.value, now);
    this.comfortGain.gain.linearRampToValueAtTime(COMFORT_NOISE_GAIN, now + COMFORT_FADE_MS / 1000);
  }

  private stopComfortNoise(): void {
    if (!this.comfortGain || !this.audioCtx) return;
    this.comfortActive = false;
    const now = this.audioCtx.currentTime;
    this.comfortGain.gain.cancelScheduledValues(now);
    this.comfortGain.gain.setValueAtTime(this.comfortGain.gain.value, now);
    this.comfortGain.gain.linearRampToValueAtTime(0, now + COMFORT_FADE_MS / 1000);
  }

  private handleRemoteTrack(event: RTCTrackEvent): void {
    if (!this.audioCtx) return;
    const remoteStream = event.streams[0];
    if (!remoteStream) return;
    const remoteSource = this.audioCtx.createMediaStreamSource(remoteStream);
    remoteSource.connect(this.audioCtx.destination);
    this.onTrack?.(event);
  }

  private async applyOpusConstraints(): Promise<void> {
    if (!this.pc) return;
    const senders = this.pc.getSenders();
    for (const sender of senders) {
      if (sender.track?.kind !== "audio") continue;
      const params = sender.getParameters();
      if (params.encodings.length === 0) params.encodings = [{}];
      for (const enc of params.encodings) {
        if (this.config.opusBitrate !== "auto") {
          enc.maxBitrate = this.config.opusBitrate;
        }
      }
      try {
        await sender.setParameters(params);
      } catch {
        // Some browsers don't support all params
      }
    }
  }

  private mungeOpusSdp(sdp: string): string {
    const bitrate = this.config.opusBitrate === "auto" ? 64000 : this.config.opusBitrate;
    const fmtpExtra = [
      `maxaveragebitrate=${bitrate}`,
      `useinbandfec=${this.config.opusFec ? 1 : 0}`,
      "usedtx=1",
      "stereo=0",
      `maxplaybackrate=${bitrate >= 48000 ? 48000 : 16000}`,
      "ptime=20",
      "maxptime=60",
    ].join(";");

    return sdp.replace(
      /(a=fmtp:111 )(.*)/g,
      `$1$2;${fmtpExtra}`,
    );
  }
}

const QUALITY_PARAMS: Record<QualityLevel, { bitrate: number; fec: boolean }> = {
  hd:      { bitrate: 64000, fec: false },
  normal:  { bitrate: 24000, fec: true },
  economy: { bitrate: 12000, fec: true },
};
