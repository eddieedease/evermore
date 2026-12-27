/**
 * Procedural, eerie background music — one mood per area.
 * Pure Web Audio: a lookahead scheduler plays pads, a drone, a bass figure
 * and a slowly mutating melody phrase through a soft echo. No audio files.
 */

export type MusicTrackId =
  | 'title'
  | 'village'
  | 'valley'
  | 'boss'
  | 'crypt'
  | 'frost'
  | 'finale'
  | 'goudvis'
  | 'triumph'
  | 'victory';

interface TrackDef {
  bpm: number;
  /** MIDI note of the tonic. */
  root: number;
  /** Scale as semitone offsets. */
  scale: number[];
  /** Chord progression, one chord (scale degrees) per bar. */
  chords: number[][];
  /** Bass figure: 8 eighth-note steps per bar (scale degree or null). */
  bass: Array<number | null>;
  /** Chance a melody step sounds (0..1). */
  density: number;
  /** Melody octave offset in semitones relative to root. */
  melodyOctave: number;
  melodyWave: OscillatorType;
  padWave: OscillatorType;
  bassWave: OscillatorType;
  /** Lowpass cutoff for pads (Hz). */
  padCutoff: number;
  echo: { time: number; feedback: number; wet: number };
  drone: boolean;
  wind: boolean;
  /** Random low creaks/groans now and then. */
  creaks: boolean;
  volume: number;
  /** A fixed tune (32 eighth notes, scale degrees) instead of a wandering one. */
  theme?: Array<number | null>;
  /** One bar of eighth notes: k kick, s snare, h hat, . rest. */
  drums?: string;
  /** Running chord notes under the tune. */
  arp?: boolean;
}

const _ = null;
/** Goudvis' theme: stormy in the finale, a music box in the dark, bright at the end. */
const GOUDVIS_THEME = [
  0, _, 4, _, 3, 2, 0, _,
  2, _, 4, _, 5, _, 4, _,
  7, _, 6, 4, 5, _, 3, _,
  4, _, 2, _, 1, _, _, _,
];
const THEME_CHORDS = [[0, 2, 4], [5, 0, 2], [3, 5, 0], [4, 6, 1]];

const TRACKS: Record<MusicTrackId, TrackDef> = {
  // Mysterious, slow minor arpeggios over a soft pad
  title: {
    bpm: 68,
    root: 57,
    scale: [0, 2, 3, 5, 7, 8, 10],
    chords: [[0, 2, 4], [5, 0, 2], [3, 5, 0], [4, 6, 1]],
    bass: [0, null, null, null, 4, null, null, null],
    density: 0.32,
    melodyOctave: 12,
    melodyWave: 'triangle',
    padWave: 'triangle',
    bassWave: 'sine',
    padCutoff: 900,
    echo: { time: 0.44, feedback: 0.38, wet: 0.35 },
    drone: true,
    wind: false,
    creaks: false,
    volume: 0.9,
  },
  // Warm but melancholic music-box village theme
  village: {
    bpm: 78,
    root: 55,
    scale: [0, 2, 3, 5, 7, 8, 10],
    chords: [[0, 2, 4], [3, 5, 0], [6, 1, 3], [4, 6, 1]],
    bass: [0, null, 4, null, 0, null, 4, null],
    density: 0.42,
    melodyOctave: 12,
    melodyWave: 'sine',
    padWave: 'triangle',
    bassWave: 'triangle',
    padCutoff: 1200,
    echo: { time: 0.32, feedback: 0.25, wet: 0.25 },
    drone: false,
    wind: false,
    creaks: false,
    volume: 0.85,
  },
  // Dorian jungle valley: plucky, curious, a bit uneasy
  valley: {
    bpm: 84,
    root: 50,
    scale: [0, 2, 3, 5, 7, 9, 10],
    chords: [[0, 2, 4], [6, 1, 3], [3, 5, 0], [0, 2, 4]],
    bass: [0, null, 0, 4, null, 0, null, 6],
    density: 0.36,
    melodyOctave: 12,
    melodyWave: 'triangle',
    padWave: 'sawtooth',
    bassWave: 'triangle',
    padCutoff: 650,
    echo: { time: 0.36, feedback: 0.3, wet: 0.28 },
    drone: true,
    wind: false,
    creaks: false,
    volume: 0.8,
  },
  // Phrygian ostinato: tense spider lair
  boss: {
    bpm: 116,
    root: 45,
    scale: [0, 1, 3, 5, 7, 8, 10],
    chords: [[0, 2, 4], [1, 3, 5], [0, 2, 4], [6, 1, 3]],
    bass: [0, 0, 1, 0, 0, 0, 6, 1],
    density: 0.3,
    melodyOctave: 12,
    melodyWave: 'square',
    padWave: 'sawtooth',
    bassWave: 'square',
    padCutoff: 700,
    echo: { time: 0.26, feedback: 0.3, wet: 0.22 },
    drone: true,
    wind: false,
    creaks: false,
    volume: 0.7,
  },
  // Near-silent crypt: a low drone, distant bells, groaning stone
  crypt: {
    bpm: 52,
    root: 41,
    scale: [0, 1, 3, 5, 6, 8, 10],
    chords: [[0, 4], [1, 4], [0, 3], [6, 3]],
    bass: [0, null, null, null, null, null, null, null],
    density: 0.14,
    melodyOctave: 24,
    melodyWave: 'sine',
    padWave: 'sine',
    bassWave: 'sine',
    padCutoff: 500,
    echo: { time: 0.62, feedback: 0.55, wet: 0.5 },
    drone: true,
    wind: false,
    creaks: true,
    volume: 1,
  },
  // Glassy bells over howling wind on the frozen lake
  frost: {
    bpm: 64,
    root: 52,
    scale: [0, 2, 3, 6, 7, 8, 11],
    chords: [[0, 2, 4], [5, 0, 2], [3, 5, 0], [4, 6, 1]],
    bass: [0, null, null, null, null, null, 4, null],
    density: 0.22,
    melodyOctave: 24,
    melodyWave: 'sine',
    padWave: 'triangle',
    bassWave: 'sine',
    padCutoff: 1600,
    echo: { time: 0.5, feedback: 0.45, wet: 0.45 },
    drone: false,
    wind: true,
    creaks: false,
    volume: 0.9,
  },
  // The Sun Eater: her theme in a storm
  finale: {
    bpm: 138,
    root: 45,
    scale: [0, 2, 3, 5, 7, 8, 11],
    chords: THEME_CHORDS,
    bass: [0, 0, 7, 0, 0, 7, 0, 4],
    density: 0.5,
    melodyOctave: 24,
    melodyWave: 'square',
    padWave: 'sawtooth',
    bassWave: 'square',
    padCutoff: 900,
    echo: { time: 0.22, feedback: 0.28, wet: 0.2 },
    drone: true,
    wind: false,
    creaks: false,
    volume: 0.75,
    theme: GOUDVIS_THEME,
    drums: 'khshkksh',
    arp: true,
  },
  // Alone in the dark: a music box and a heartbeat
  goudvis: {
    bpm: 66,
    root: 57,
    scale: [0, 2, 3, 5, 7, 8, 10],
    chords: THEME_CHORDS,
    bass: [0, null, null, null, null, null, null, null],
    density: 0.5,
    melodyOctave: 24,
    melodyWave: 'sine',
    padWave: 'sine',
    bassWave: 'sine',
    padCutoff: 700,
    echo: { time: 0.45, feedback: 0.45, wet: 0.45 },
    drone: true,
    wind: true,
    creaks: false,
    volume: 1,
    theme: GOUDVIS_THEME,
    drums: 'kk......',
  },
  // Together: the same tune with the sun on it
  triumph: {
    bpm: 148,
    root: 48,
    scale: [0, 2, 4, 5, 7, 9, 11],
    chords: THEME_CHORDS,
    bass: [0, 0, 4, 0, 7, 0, 4, 0],
    density: 0.5,
    melodyOctave: 24,
    melodyWave: 'square',
    padWave: 'sawtooth',
    bassWave: 'triangle',
    padCutoff: 1300,
    echo: { time: 0.2, feedback: 0.25, wet: 0.22 },
    drone: false,
    wind: false,
    creaks: false,
    volume: 0.8,
    theme: GOUDVIS_THEME,
    drums: 'khskkhsh',
    arp: true,
  },
  // Calm, hopeful major ending, with Goudvis' theme
  victory: {
    bpm: 72,
    root: 60,
    scale: [0, 2, 4, 5, 7, 9, 11],
    chords: THEME_CHORDS,
    bass: [0, null, null, null, 4, null, null, null],
    density: 0.4,
    melodyOctave: 12,
    melodyWave: 'triangle',
    padWave: 'triangle',
    bassWave: 'sine',
    padCutoff: 1400,
    echo: { time: 0.4, feedback: 0.3, wet: 0.3 },
    drone: false,
    wind: false,
    creaks: false,
    volume: 0.85,
    theme: GOUDVIS_THEME,
  },
};

const STEPS_PER_BAR = 8;
const PHRASE_BARS = 4;
const LOOKAHEAD_S = 0.25;
const TICK_MS = 60;
const MUSIC_LEVEL = 0.55;

function midiToHz(m: number): number {
  return 440 * Math.pow(2, (m - 69) / 12);
}

/** Small deterministic RNG so each area's phrases have a recognisable shape. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface ActiveTrack {
  id: MusicTrackId;
  def: TrackDef;
  bus: GainNode;
  echoIn: GainNode;
  nodes: AudioNode[];
  windSrc: AudioBufferSourceNode | null;
  step: number;
  nextTime: number;
  phrase: Array<number | null>;
  rng: () => number;
}

export class MusicPlayer {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private current: ActiveTrack | null = null;
  private wanted: MusicTrackId | null = null;
  private timer: number | null = null;
  private muted = false;
  private noiseBuffer: AudioBuffer | null = null;

  /** Called by the SFX engine once the AudioContext exists (after a user gesture). */
  public attach(ctx: AudioContext): void {
    if (this.ctx === ctx) return;
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : MUSIC_LEVEL;
    this.master.connect(ctx.destination);
    if (this.wanted) {
      const w = this.wanted;
      this.wanted = null;
      this.play(w);
    }
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(muted ? 0 : MUSIC_LEVEL, this.ctx.currentTime, 0.08);
    }
  }

  public play(id: MusicTrackId): void {
    if (this.current?.id === id) return;
    if (!this.ctx || !this.master) {
      this.wanted = id;
      return;
    }
    this.fadeOutCurrent();
    this.current = this.startTrack(id);
    if (this.timer === null) {
      this.timer = window.setInterval(() => this.schedule(), TICK_MS);
    }
    this.schedule();
  }

  public stop(): void {
    this.wanted = null;
    this.fadeOutCurrent();
    this.current = null;
  }

  private fadeOutCurrent(): void {
    const old = this.current;
    if (!old || !this.ctx) return;
    const now = this.ctx.currentTime;
    old.bus.gain.cancelScheduledValues(now);
    old.bus.gain.setValueAtTime(old.bus.gain.value, now);
    old.bus.gain.linearRampToValueAtTime(0, now + 1.2);
    window.setTimeout(() => {
      try {
        old.windSrc?.stop();
      } catch {
        /* already stopped */
      }
      old.bus.disconnect();
      for (const n of old.nodes) n.disconnect();
    }, 1800);
  }

  private startTrack(id: MusicTrackId): ActiveTrack {
    const ctx = this.ctx!;
    const def = TRACKS[id];

    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0, ctx.currentTime);
    bus.gain.linearRampToValueAtTime(def.volume, ctx.currentTime + 1.5);
    bus.connect(this.master!);

    // Soft feedback echo for the eerie tail
    const echoIn = ctx.createGain();
    echoIn.gain.value = def.echo.wet;
    const delay = ctx.createDelay(2);
    delay.delayTime.value = def.echo.time;
    const fb = ctx.createGain();
    fb.gain.value = def.echo.feedback;
    const damp = ctx.createBiquadFilter();
    damp.type = 'lowpass';
    damp.frequency.value = 1800;
    echoIn.connect(delay);
    delay.connect(damp);
    damp.connect(fb);
    fb.connect(delay);
    damp.connect(bus);

    const track: ActiveTrack = {
      id,
      def,
      bus,
      echoIn,
      nodes: [echoIn, delay, fb, damp],
      windSrc: null,
      step: 0,
      nextTime: ctx.currentTime + 0.1,
      phrase: [],
      rng: mulberry32(id.length * 7919 + def.root * 31),
    };
    track.phrase = this.makePhrase(track);

    if (def.wind) track.windSrc = this.startWind(track);
    return track;
  }

  /** A melody phrase as a random walk over the scale, so it sounds intentional. */
  private makePhrase(t: ActiveTrack): Array<number | null> {
    if (t.def.theme) return t.def.theme;
    const len = STEPS_PER_BAR * PHRASE_BARS;
    const out: Array<number | null> = [];
    let degree = Math.floor(t.rng() * 5);
    for (let i = 0; i < len; i++) {
      const strong = i % 4 === 0;
      const chance = t.def.density * (strong ? 1.6 : 0.8);
      if (t.rng() < chance) {
        const stepMove = [-2, -1, -1, 0, 1, 1, 2][Math.floor(t.rng() * 7)];
        degree = Math.max(-2, Math.min(9, degree + stepMove));
        out.push(degree);
      } else {
        out.push(null);
      }
    }
    // End the phrase on a chord tone for a sense of return
    out[len - 4] = 0;
    return out;
  }

  private degreeToMidi(t: ActiveTrack, degree: number, octaveOffset: number): number {
    const n = t.def.scale.length;
    const oct = Math.floor(degree / n);
    const idx = ((degree % n) + n) % n;
    return t.def.root + octaveOffset + oct * 12 + t.def.scale[idx];
  }

  private schedule(): void {
    const t = this.current;
    const ctx = this.ctx;
    if (!t || !ctx) return;
    const stepDur = 60 / t.def.bpm / 2;

    while (t.nextTime < ctx.currentTime + LOOKAHEAD_S) {
      this.playStep(t, t.step, t.nextTime, stepDur);
      t.step += 1;
      t.nextTime += stepDur;
    }
  }

  private playStep(t: ActiveTrack, step: number, time: number, stepDur: number): void {
    const def = t.def;
    const inBar = step % STEPS_PER_BAR;
    const bar = Math.floor(step / STEPS_PER_BAR);
    const barDur = stepDur * STEPS_PER_BAR;
    const phraseLen = STEPS_PER_BAR * PHRASE_BARS;

    // New phrase variation every 2 loops so it never feels like a short loop
    if (step > 0 && step % (phraseLen * 2) === 0) t.phrase = this.makePhrase(t);

    if (inBar === 0) {
      const chord = def.chords[bar % def.chords.length];
      for (const deg of chord) {
        const midi = this.degreeToMidi(t, deg, 0);
        this.pad(t, midiToHz(midi), time, barDur * 1.05);
      }
      if (def.drone && bar % PHRASE_BARS === 0) {
        this.voice(t, midiToHz(def.root - 12), time, barDur * PHRASE_BARS, 'sine', 0.05, 1.5, 2, false);
        this.voice(t, midiToHz(def.root - 5), time, barDur * PHRASE_BARS, 'sine', 0.018, 2, 2, false);
      }
    }

    const b = def.bass[inBar];
    if (b !== null && b !== undefined) {
      const midi = this.degreeToMidi(t, b, -12);
      this.voice(t, midiToHz(midi), time, stepDur * 1.6, def.bassWave, 0.05, 0.01, 0.25, false);
    }

    const m = t.phrase[step % phraseLen];
    if (m !== null && m !== undefined) {
      const midi = this.degreeToMidi(t, m, def.melodyOctave);
      const vol = def.melodyWave === 'square' ? 0.018 : 0.038;
      this.voice(t, midiToHz(midi), time, stepDur * 1.8, def.melodyWave, vol, 0.01, 0.6, true);
    }

    if (def.arp) {
      const chord = def.chords[bar % def.chords.length];
      for (const half of [0, 1]) {
        const midi = this.degreeToMidi(t, chord[(inBar * 2 + half) % chord.length], 12);
        this.voice(t, midiToHz(midi), time + (half * stepDur) / 2, stepDur * 0.4, 'triangle', 0.014, 0.005, 0.08, true);
      }
    }

    const drum = def.drums?.[inBar];
    if (drum && drum !== '.') this.drum(t, drum, time);

    if (def.creaks && inBar === 3 && t.rng() < 0.22) {
      // Distant groaning stone: slow detuned glide down
      const f = 70 + t.rng() * 40;
      this.glide(t, f, f * 0.6, time, barDur * 1.5);
    }
  }

  private voice(
    t: ActiveTrack,
    freq: number,
    time: number,
    dur: number,
    type: OscillatorType,
    vol: number,
    attack: number,
    release: number,
    toEcho: boolean,
  ): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vol, time + attack);
    g.gain.setValueAtTime(vol, time + Math.max(attack, dur - release));
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur + release);
    osc.connect(g);
    g.connect(t.bus);
    if (toEcho) g.connect(t.echoIn);
    osc.start(time);
    osc.stop(time + dur + release + 0.05);
  }

  private drum(t: ActiveTrack, kind: string, time: number): void {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    g.connect(t.bus);
    if (kind === 'k') {
      const osc = ctx.createOscillator();
      osc.frequency.setValueAtTime(130, time);
      osc.frequency.exponentialRampToValueAtTime(42, time + 0.12);
      g.gain.setValueAtTime(0.16, time);
      g.gain.exponentialRampToValueAtTime(0.001, time + 0.2);
      osc.connect(g);
      osc.start(time);
      osc.stop(time + 0.22);
      return;
    }
    const length = kind === 's' ? 0.16 : 0.045;
    const src = ctx.createBufferSource();
    src.buffer = this.noise();
    const filter = ctx.createBiquadFilter();
    filter.type = kind === 's' ? 'bandpass' : 'highpass';
    filter.frequency.value = kind === 's' ? 1900 : 7000;
    g.gain.setValueAtTime(kind === 's' ? 0.09 : 0.025, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + length);
    src.connect(filter);
    filter.connect(g);
    src.start(time, Math.random() * 2);
    src.stop(time + length + 0.02);
  }

  /** Three seconds of white noise, shared by the wind and the drums. */
  private noise(): AudioBuffer {
    const ctx = this.ctx!;
    if (!this.noiseBuffer) {
      const len = ctx.sampleRate * 3;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buf;
    }
    return this.noiseBuffer;
  }

  private pad(t: ActiveTrack, freq: number, time: number, dur: number): void {
    const ctx = this.ctx!;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = t.def.padCutoff;
    const g = ctx.createGain();
    const vol = t.def.padWave === 'sawtooth' ? 0.012 : 0.022;
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(vol, time + Math.min(1.2, dur * 0.4));
    g.gain.setValueAtTime(vol, time + dur * 0.7);
    g.gain.linearRampToValueAtTime(0.0001, time + dur + 0.6);
    filter.connect(g);
    g.connect(t.bus);
    g.connect(t.echoIn);

    for (const cents of [-7, 7]) {
      const osc = ctx.createOscillator();
      osc.type = t.def.padWave;
      osc.frequency.setValueAtTime(freq, time);
      osc.detune.setValueAtTime(cents, time);
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + dur + 0.7);
    }
  }

  private glide(t: ActiveTrack, from: number, to: number, time: number, dur: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(from, time);
    osc.frequency.exponentialRampToValueAtTime(to, time + dur);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 260;
    g.gain.setValueAtTime(0.0001, time);
    g.gain.linearRampToValueAtTime(0.03, time + dur * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, time + dur);
    osc.connect(filter);
    filter.connect(g);
    g.connect(t.bus);
    g.connect(t.echoIn);
    osc.start(time);
    osc.stop(time + dur + 0.05);
  }

  private startWind(t: ActiveTrack): AudioBufferSourceNode {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise();
    src.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 500;
    bp.Q.value = 1.4;
    // Slow LFO sweeping the wind's pitch for gusts
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 320;
    lfo.connect(lfoGain);
    lfoGain.connect(bp.frequency);
    const g = ctx.createGain();
    g.gain.value = 0.03;
    src.connect(bp);
    bp.connect(g);
    g.connect(t.bus);
    src.start();
    lfo.start();
    t.nodes.push(bp, lfo, lfoGain, g);
    const origStop = src.stop.bind(src);
    src.stop = (when?: number) => {
      origStop(when);
      lfo.stop(when);
    };
    return src;
  }
}
