"use client";

const RING_FREQ_1 = 440;
const RING_FREQ_2 = 480;
const RING_ON_MS = 2000;
const RING_OFF_MS = 4000;
const FADE_IN_MS = 300;
const MAX_VOLUME = 0.15;

export class CallRingtone {
  private ctx: AudioContext | null = null;
  private gainNode: GainNode | null = null;
  private osc1: OscillatorNode | null = null;
  private osc2: OscillatorNode | null = null;
  private cycleTimer: ReturnType<typeof setTimeout> | null = null;
  private active = false;

  start(): void {
    if (this.active) return;
    this.active = true;
    this.ctx = new AudioContext();
    this.gainNode = this.ctx.createGain();
    this.gainNode.gain.value = 0;
    this.gainNode.connect(this.ctx.destination);
    this.ringCycle();
  }

  stop(): void {
    this.active = false;
    if (this.cycleTimer) {
      clearTimeout(this.cycleTimer);
      this.cycleTimer = null;
    }
    this.stopOscillators();
    this.ctx?.close();
    this.ctx = null;
    this.gainNode = null;
  }

  private ringCycle(): void {
    if (!this.active || !this.ctx || !this.gainNode) return;
    this.startOscillators();
    const now = this.ctx.currentTime;
    this.gainNode.gain.cancelScheduledValues(now);
    this.gainNode.gain.setValueAtTime(0, now);
    this.gainNode.gain.linearRampToValueAtTime(MAX_VOLUME, now + FADE_IN_MS / 1000);
    this.gainNode.gain.setValueAtTime(MAX_VOLUME, now + (RING_ON_MS - 50) / 1000);
    this.gainNode.gain.linearRampToValueAtTime(0, now + RING_ON_MS / 1000);

    this.cycleTimer = setTimeout(() => {
      this.stopOscillators();
      this.cycleTimer = setTimeout(() => this.ringCycle(), RING_OFF_MS);
    }, RING_ON_MS);
  }

  private startOscillators(): void {
    if (!this.ctx || !this.gainNode) return;
    this.osc1 = this.ctx.createOscillator();
    this.osc1.type = "sine";
    this.osc1.frequency.value = RING_FREQ_1;
    this.osc2 = this.ctx.createOscillator();
    this.osc2.type = "sine";
    this.osc2.frequency.value = RING_FREQ_2;
    this.osc1.connect(this.gainNode);
    this.osc2.connect(this.gainNode);
    this.osc1.start();
    this.osc2.start();
  }

  private stopOscillators(): void {
    this.osc1?.stop();
    this.osc1?.disconnect();
    this.osc1 = null;
    this.osc2?.stop();
    this.osc2?.disconnect();
    this.osc2 = null;
  }
}
