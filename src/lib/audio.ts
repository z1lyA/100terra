import type { Rarity } from '../types/card';

/**
 * Zero-asset Web Audio synthesizer for tactile gacha & telemetry sound effects.
 * Respects browser autoplay policy by unlocking AudioContext on first user gesture.
 */
class TerraAudio {
  private ctx: AudioContext | null = null;
  private muted = false;

  setMuted(m: boolean) {
    this.muted = m;
  }

  isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  /** Subtle orbital lock-on charge sound scaled by rarity */
  playCharge(rarity: Rarity) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const durMap: Record<Rarity, number> = {
      N: 0.35,
      R: 0.5,
      SR: 0.72,
      SSR: 0.98,
      UR: 1.25,
    };
    const endFreqMap: Record<Rarity, number> = {
      N: 260,
      R: 360,
      SR: 520,
      SSR: 680,
      UR: 880,
    };
    const dur = durMap[rarity];

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = rarity === 'UR' || rarity === 'SSR' ? 'sawtooth' : 'triangle';

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(280, now);
    filter.frequency.exponentialRampToValueAtTime(
      rarity === 'UR' ? 3200 : 1800,
      now + dur
    );

    osc.frequency.setValueAtTime(85, now);
    osc.frequency.exponentialRampToValueAtTime(endFreqMap[rarity], now + dur);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + dur * 0.6);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + dur + 0.04);
  }

  /** Crisp telemetry ping when the satellite locks onto the coordinate */
  playLockPing() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1046, now);
    osc.frequency.exponentialRampToValueAtTime(1568, now + 0.09);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  /** Card reveal chord tailored to rarity tier */
  playReveal(rarity: Rarity) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const chords: Record<Rarity, number[]> = {
      N: [392, 493.88],
      R: [392, 493.88, 587.33],
      SR: [440, 554.37, 659.25, 880],
      SSR: [392, 493.88, 587.33, 739.99, 987.77],
      UR: [261.63, 392, 493.88, 659.25, 783.99, 1046.5],
    };

    chords[rarity].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = rarity === 'UR' && idx < 2 ? 'triangle' : 'sine';
      const start = now + idx * 0.055;
      const tail = rarity === 'UR' ? 1.1 : rarity === 'SSR' ? 0.85 : 0.55;

      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.06 / Math.max(1, idx * 0.35), start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + tail);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + tail + 0.05);
    });
  }

  /** Light UI click */
  playClick() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.05);
    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
  }
}

export const terraAudio = new TerraAudio();
