"use client";

class NotificationSound {
  private ctx: AudioContext | null = null;
  private unlocked = false;

  unlock(): void {
    if (this.unlocked) return;
    try {
      const ctx = new AudioContext();
      const buf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
      ctx.close().catch(() => {});
      this.unlocked = true;
    } catch {}
  }

  play(): void {
    try {
      this.ctx = new AudioContext();
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    } catch (e) {
      console.warn("[notify:sound] AudioContext failed:", e);
      return;
    }

    const gain = this.ctx.createGain();
    gain.connect(this.ctx.destination);

    const now = this.ctx.currentTime;
    const vol = 0.08;
    const fade = 0.02;

    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(vol, now + fade);
    gain.gain.setValueAtTime(vol, now + 0.08);
    gain.gain.linearRampToValueAtTime(0, now + 0.1);

    gain.gain.setValueAtTime(0, now + 0.13);
    gain.gain.linearRampToValueAtTime(vol, now + 0.13 + fade);
    gain.gain.setValueAtTime(vol, now + 0.21);
    gain.gain.linearRampToValueAtTime(0, now + 0.23);

    const osc1 = this.ctx.createOscillator();
    osc1.type = "sine";
    osc1.frequency.value = 880;
    osc1.connect(gain);
    osc1.start(now);
    osc1.stop(now + 0.1);

    const osc2 = this.ctx.createOscillator();
    osc2.type = "sine";
    osc2.frequency.value = 1046.5;
    osc2.connect(gain);
    osc2.start(now + 0.13);
    osc2.stop(now + 0.23);

    const ctx = this.ctx;
    osc2.onended = () => {
      gain.disconnect();
      ctx.close().catch(() => {});
    };
    this.ctx = null;
  }
}

export const notificationSound = new NotificationSound();
