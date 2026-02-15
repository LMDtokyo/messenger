"use client";

export class SpeakerDetector {
  private activeSpeaker: string | null = null;
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private pending: string | null = null;

  constructor(
    private debounceMs: number = 500,
    private threshold: number = 0.05,
    private onChange: (fp: string | null) => void,
  ) {}

  update(amplitudes: Map<string, number>): void {
    let maxFp: string | null = null;
    let maxAmp = 0;

    for (const [fp, amp] of amplitudes) {
      if (amp > maxAmp) {
        maxAmp = amp;
        maxFp = fp;
      }
    }

    const candidate = maxAmp >= this.threshold ? maxFp : null;

    if (candidate === this.activeSpeaker) {
      this.clearPending();
      return;
    }

    if (candidate === this.pending) return;

    this.clearPending();
    this.pending = candidate;
    this.debounceTimer = setTimeout(() => {
      this.activeSpeaker = this.pending;
      this.pending = null;
      this.debounceTimer = null;
      this.onChange(this.activeSpeaker);
    }, this.debounceMs);
  }

  getActiveSpeaker(): string | null {
    return this.activeSpeaker;
  }

  private clearPending(): void {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    this.pending = null;
  }

  dispose(): void {
    this.clearPending();
    this.activeSpeaker = null;
  }
}
