"use client";

export type QualityLevel = "hd" | "normal" | "economy";

export interface NetworkStats {
  rtt: number;
  packetLoss: number;
  jitter: number;
  availableBitrate: number;
}

export interface BandwidthEstimatorConfig {
  onQualityChange: (level: QualityLevel, stats: NetworkStats) => void;
}

const POLL_INTERVAL_MS = 500;
const HISTORY_SIZE = 10;
const UPGRADE_THRESHOLD = 5;
const DOWNGRADE_THRESHOLD = 2;

const QUALITY_THRESHOLDS = {
  hd:     { maxRtt: 100, maxLoss: 0.03, minBitrate: 48000 },
  normal: { maxRtt: 300, maxLoss: 0.15, minBitrate: 16000 },
} as const;

export class BandwidthEstimator {
  private pc: RTCPeerConnection;
  private config: BandwidthEstimatorConfig;
  private interval: ReturnType<typeof setInterval> | null = null;
  private currentLevel: QualityLevel = "hd";
  private history: NetworkStats[] = [];
  private consecutiveUp = 0;
  private consecutiveDown = 0;
  private prevBytesSent = 0;
  private prevBytesReceived = 0;
  private prevTimestamp = 0;

  constructor(pc: RTCPeerConnection, config: BandwidthEstimatorConfig) {
    this.pc = pc;
    this.config = config;
  }

  start(): void {
    if (this.interval) return;
    this.interval = setInterval(() => this.tick(), POLL_INTERVAL_MS);
  }

  stop(): void {
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
    this.history = [];
    this.consecutiveUp = 0;
    this.consecutiveDown = 0;
  }

  getCurrentLevel(): QualityLevel {
    return this.currentLevel;
  }

  getLatestStats(): NetworkStats | null {
    return this.history.length > 0 ? this.history[this.history.length - 1] : null;
  }

  private async tick(): Promise<void> {
    const stats = await this.measure();
    this.history.push(stats);
    if (this.history.length > HISTORY_SIZE) this.history.shift();

    const target = this.evaluateQuality(stats);

    if (target === this.currentLevel) {
      this.consecutiveUp = 0;
      this.consecutiveDown = 0;
      return;
    }

    const isUpgrade = this.qualityRank(target) > this.qualityRank(this.currentLevel);
    if (isUpgrade) {
      this.consecutiveUp++;
      this.consecutiveDown = 0;
      if (this.consecutiveUp >= UPGRADE_THRESHOLD) {
        this.setLevel(target, stats);
      }
    } else {
      this.consecutiveDown++;
      this.consecutiveUp = 0;
      if (this.consecutiveDown >= DOWNGRADE_THRESHOLD) {
        this.setLevel(target, stats);
      }
    }
  }

  private setLevel(level: QualityLevel, stats: NetworkStats): void {
    this.currentLevel = level;
    this.consecutiveUp = 0;
    this.consecutiveDown = 0;
    this.config.onQualityChange(level, stats);
  }

  private qualityRank(level: QualityLevel): number {
    if (level === "hd") return 2;
    if (level === "normal") return 1;
    return 0;
  }

  private async measure(): Promise<NetworkStats> {
    const report = await this.pc.getStats();
    let rtt = 0;
    let packetLoss = 0;
    let jitter = 0;
    let totalBytesSent = 0;
    let totalBytesReceived = 0;
    let timestamp = 0;

    report.forEach((stat) => {
      if (stat.type === "candidate-pair" && stat.state === "succeeded") {
        rtt = stat.currentRoundTripTime ? stat.currentRoundTripTime * 1000 : 0;
        totalBytesSent = stat.bytesSent ?? 0;
        totalBytesReceived = stat.bytesReceived ?? 0;
        timestamp = stat.timestamp;
      }
      if (stat.type === "inbound-rtp" && stat.kind === "audio") {
        const lost = stat.packetsLost ?? 0;
        const received = stat.packetsReceived ?? 0;
        const total = lost + received;
        packetLoss = total > 0 ? lost / total : 0;
        jitter = stat.jitter ? stat.jitter * 1000 : 0;
      }
    });

    let availableBitrate = 0;
    if (this.prevTimestamp > 0 && timestamp > this.prevTimestamp) {
      const dtSec = (timestamp - this.prevTimestamp) / 1000;
      const deltaBytes = (totalBytesSent - this.prevBytesSent) + (totalBytesReceived - this.prevBytesReceived);
      availableBitrate = (deltaBytes * 8) / dtSec;
    }

    this.prevBytesSent = totalBytesSent;
    this.prevBytesReceived = totalBytesReceived;
    this.prevTimestamp = timestamp;

    return { rtt, packetLoss, jitter, availableBitrate };
  }

  private evaluateQuality(stats: NetworkStats): QualityLevel {
    const { rtt, packetLoss } = stats;
    const hd = QUALITY_THRESHOLDS.hd;
    if (rtt <= hd.maxRtt && packetLoss <= hd.maxLoss) return "hd";
    const normal = QUALITY_THRESHOLDS.normal;
    if (rtt <= normal.maxRtt && packetLoss <= normal.maxLoss) return "normal";
    return "economy";
  }
}
