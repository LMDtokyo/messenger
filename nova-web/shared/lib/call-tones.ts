"use client";

export type ToneType = "incoming" | "ringback" | "busy" | "ended" | "connected";

interface ToneConfig {
  freqs: number[];
  onMs: number;
  offMs: number;
  volume: number;
  loop: boolean;
  maxCycles?: number;
  waveform?: OscillatorType;
  fadeMs?: number;
}

const TONES: Record<ToneType, ToneConfig> = {
  incoming:  { freqs: [440, 480], onMs: 2000, offMs: 4000, volume: 0.15, loop: true, fadeMs: 300 },
  ringback:  { freqs: [425],      onMs: 1000, offMs: 4000, volume: 0.10, loop: true, fadeMs: 80 },
  busy:      { freqs: [425],      onMs: 350,  offMs: 350,  volume: 0.12, loop: true, maxCycles: 4, fadeMs: 30 },
  ended:     { freqs: [480, 620], onMs: 200,  offMs: 0,    volume: 0.08, loop: false, waveform: "triangle" },
  connected: { freqs: [880],      onMs: 150,  offMs: 0,    volume: 0.06, loop: false, waveform: "sine" },
};

export class CallTones {
  private ctx: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private oscillators: OscillatorNode[] = [];
  private cycleTimer: ReturnType<typeof setTimeout> | null = null;
  private activeTone: ToneType | null = null;
  private cycleCount = 0;

  play(tone: ToneType): void {
    this.stop();
    this.activeTone = tone;
    this.cycleCount = 0;
    this.ctx = new AudioContext();
    this.gainNode = this.ctx.createGain();
    this.gainNode.gain.value = 0;
    this.gainNode.connect(this.ctx.destination);
    this.runCycle(TONES[tone]);
  }

  stop(): void {
    this.activeTone = null;
    if (this.cycleTimer) {
      clearTimeout(this.cycleTimer);
      this.cycleTimer = null;
    }
    this.stopOscillators();
    this.ctx?.close();
    this.ctx = null;
    this.gainNode = null;
  }

  isPlaying(): boolean {
    return this.activeTone !== null;
  }

  private runCycle(cfg: ToneConfig): void {
    if (!this.activeTone || !this.ctx || !this.gainNode) return;

    if (cfg.maxCycles && this.cycleCount >= cfg.maxCycles) {
      this.stop();
      return;
    }
    this.cycleCount++;

    this.startOscillators(cfg);
    const now = this.ctx.currentTime;
    const fade = (cfg.fadeMs ?? 50) / 1000;

    this.gainNode.gain.cancelScheduledValues(now);
    this.gainNode.gain.setValueAtTime(0, now);
    this.gainNode.gain.linearRampToValueAtTime(cfg.volume, now + fade);
    this.gainNode.gain.setValueAtTime(cfg.volume, now + (cfg.onMs - 50) / 1000);
    this.gainNode.gain.linearRampToValueAtTime(0, now + cfg.onMs / 1000);

    this.cycleTimer = setTimeout(() => {
      this.stopOscillators();
      if (!cfg.loop) {
        this.stop();
        return;
      }
      if (cfg.offMs > 0) {
        this.cycleTimer = setTimeout(() => this.runCycle(cfg), cfg.offMs);
      } else {
        this.stop();
      }
    }, cfg.onMs);
  }

  private startOscillators(cfg: ToneConfig): void {
    if (!this.ctx || !this.gainNode) return;
    const waveform = cfg.waveform ?? "sine";
    for (const freq of cfg.freqs) {
      const osc = this.ctx.createOscillator();
      osc.type = waveform;
      osc.frequency.value = freq;
      osc.connect(this.gainNode);
      osc.start();
      this.oscillators.push(osc);
    }
  }

  private stopOscillators(): void {
    for (const osc of this.oscillators) {
      osc.stop();
      osc.disconnect();
    }
    this.oscillators = [];
  }
}
