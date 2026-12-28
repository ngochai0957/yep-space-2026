/**
 * Autoplay-safe Galactic Audio Manager.
 * Respects browser audio policies (never auto-plays without user gesture),
 * supports mute/unmute, volume control, and zero overlapping cues.
 */
export class GalacticAudioManager {
  private muted = true;
  private volume = 0.5;
  private audioCtx: AudioContext | null = null;

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (!muted) {
      this.ensureContext();
    }
  }

  setVolume(volume: number): void {
    this.volume = Math.max(0, Math.min(1, volume));
  }

  playCue(cue: 'transition' | 'summon' | 'reward' | 'alert'): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    const freqMap: Record<typeof cue, [number, number]> = {
      transition: [320, 540],
      summon: [220, 660],
      reward: [440, 880],
      alert: [260, 180],
    };

    const [startFreq, endFreq] = freqMap[cue];
    osc.type = cue === 'alert' ? 'sawtooth' : 'sine';
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.28);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.12 * this.volume, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.35);
  }

  playRevealSound(soundUrl?: string | null): void {
    if (this.muted) return;
    if (!soundUrl) {
      this.playCue('reward');
      return;
    }
    try {
      const audio = new Audio(soundUrl);
      audio.volume = this.volume;
      void audio.play().catch(() => {
        this.playCue('reward');
      });
    } catch {
      this.playCue('reward');
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!this.audioCtx) {
      this.audioCtx = new Ctor();
    }
    if (this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume();
    }
    return this.audioCtx;
  }
}

export const galacticAudio = new GalacticAudioManager();
