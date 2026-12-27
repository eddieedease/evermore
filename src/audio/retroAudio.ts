import { MusicPlayer, type MusicTrackId } from './retroMusic';

/**
 * Lightweight 16-bit style Web Audio synthesizer.
 * Zero external files or network dependencies.
 */
class RetroAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private readonly music = new MusicPlayer();

  /** Creates/resumes the shared AudioContext (music needs it even while muted). */
  private getContext(): AudioContext | null {
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.music.attach(this.ctx);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  /** Context for sound effects: null while muted. */
  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    return this.getContext();
  }

  public unlock(): void {
    this.getContext();
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    this.music.setMuted(this.muted);
    return this.muted;
  }

  /** Switch background music (cross-fades; starts once audio is unlocked). */
  public playMusic(id: MusicTrackId): void {
    this.music.play(id);
  }

  public stopMusic(): void {
    this.music.stop();
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume = 0.08,
    delay = 0,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, freqEnd),
        now + duration,
      );
    }

    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  public swing(charged: boolean): void {
    if (charged) {
      this.playTone(520, 140, 0.14, 'triangle', 0.1);
      this.playTone(300, 95, 0.12, 'sawtooth', 0.04, 0.02);
    } else {
      this.playTone(340, 160, 0.09, 'triangle', 0.06);
    }
  }

  public chargeReady(tier: number): void {
    const base = tier === 1 ? 520 : tier === 2 ? 680 : 880;
    this.playTone(base, base * 1.25, 0.09, 'triangle', 0.08);
    this.playTone(base * 1.5, base * 1.5, 0.1, 'sine', 0.07, 0.06);
  }

  public chargeRelease(tier: number): void {
    if (tier >= 3) {
      this.playTone(760, 110, 0.28, 'sawtooth', 0.11);
      this.playTone(440, 80, 0.25, 'square', 0.08, 0.04);
      this.playTone(980, 260, 0.2, 'triangle', 0.08, 0.08);
    } else if (tier === 2) {
      this.playTone(620, 130, 0.22, 'sawtooth', 0.09);
      this.playTone(380, 100, 0.18, 'triangle', 0.08, 0.03);
    } else {
      this.swing(true);
    }
  }

  public weaponLevelUp(): void {
    const notes = [440, 554.37, 659.25, 880, 1108.73];
    notes.forEach((n, i) => {
      this.playTone(n, n, 0.11, 'square', 0.07, i * 0.06);
    });
  }

  public hit(): void {
    this.playTone(190, 55, 0.12, 'square', 0.09);
  }

  public armorClink(): void {
    this.playTone(920, 1280, 0.06, 'square', 0.05);
    this.playTone(640, 500, 0.07, 'triangle', 0.05, 0.04);
  }

  public hurt(): void {
    this.playTone(220, 80, 0.18, 'sawtooth', 0.08);
    this.playTone(150, 60, 0.16, 'square', 0.06, 0.05);
  }

  public bark(): void {
    // Cute retro 16-bit cat "meow!" for Goudvis
    this.playTone(580, 920, 0.08, 'triangle', 0.07, 0);
    this.playTone(920, 480, 0.14, 'triangle', 0.06, 0.07);
  }

  public sniff(): void {
    this.playTone(420, 560, 0.05, 'triangle', 0.04);
    this.playTone(480, 620, 0.05, 'triangle', 0.04, 0.09);
  }

  public digFound(): void {
    this.playTone(523.25, 523.25, 0.08, 'triangle', 0.08, 0);
    this.playTone(659.25, 659.25, 0.08, 'triangle', 0.08, 0.07);
    this.playTone(783.99, 783.99, 0.14, 'triangle', 0.09, 0.14);
  }

  public castFire(): void {
    this.playTone(240, 740, 0.15, 'sawtooth', 0.07, 0);
    this.playTone(620, 120, 0.22, 'square', 0.07, 0.12);
  }

  public castHeal(): void {
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((n, i) => {
      this.playTone(n, n * 1.02, 0.12, 'sine', 0.08, i * 0.06);
    });
  }

  public enemyDefeat(): void {
    this.playTone(320, 120, 0.1, 'square', 0.07, 0);
    this.playTone(440, 660, 0.14, 'triangle', 0.08, 0.08);
  }

  public portalOpen(): void {
    const notes = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99];
    notes.forEach((n, i) => {
      this.playTone(n, n * 1.05, 0.18, 'triangle', 0.08, i * 0.07);
    });
  }

  public bossChestOpen(): void {
    this.playTone(130, 290, 0.28, 'sawtooth', 0.09, 0);
    this.playTone(180, 90, 0.3, 'square', 0.07, 0.14);
  }

  public bossSlam(): void {
    this.playTone(150, 42, 0.25, 'sawtooth', 0.11);
    this.playTone(95, 35, 0.22, 'square', 0.09, 0.03);
  }

  public bossSpit(): void {
    this.playTone(540, 210, 0.14, 'sawtooth', 0.06);
  }

  public vorgrimRoar(): void {
    this.playTone(96, 34, 0.9, 'sawtooth', 0.13);
    this.playTone(143, 48, 0.8, 'square', 0.06, 0.05);
    this.playTone(61, 28, 1.1, 'sawtooth', 0.1, 0.12);
  }

  public freeze(): void {
    [1760, 1480, 1245, 988, 740].forEach((n, i) => this.playTone(n, n * 0.94, 0.16, 'triangle', 0.06, i * 0.05));
  }

  /** Each spark rings one note higher than the last. */
  public spark(count: number): void {
    const n = [523.25, 587.33, 659.25, 783.99, 1046.5][Math.min(5, count) - 1];
    this.playTone(n, n, 0.22, 'triangle', 0.1);
    this.playTone(n * 2, n * 2, 0.3, 'sine', 0.06, 0.07);
  }

  public levelUp(): void {
    const notes = [392, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.playTone(n, n, 0.12, 'triangle', 0.09, i * 0.075);
    });
  }

  public victoryFanfare(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5];
    const delays = [0, 0.1, 0.2, 0.32, 0.48, 0.6];
    notes.forEach((n, i) => {
      this.playTone(n, n, i === 5 ? 0.4 : 0.14, 'triangle', 0.1, delays[i]);
      this.playTone(n * 0.5, n * 0.5, i === 5 ? 0.4 : 0.14, 'square', 0.05, delays[i]);
    });
  }

  public switchChar(): void {
    this.playTone(380, 560, 0.07, 'triangle', 0.06);
  }
}

export const retroAudio = new RetroAudio();
