import { lerp } from '../shared/math';
import { HARMONIES, nextPluck, noteHz, songHarmony, type Harmony, type Mood } from './music';
import type { Room } from './room';
import { pluck, PLUCK_HZ } from './tones';

const BEAT = 0.54;
const BEATS_PER_CHORD = 20;
/** Notes are placed this far ahead, so that a busy moment on screen is never heard. */
const AHEAD = 0.6;
const PAD_LEVEL = 0.05;

interface Character {
  /** How likely a note is on any beat. */
  readonly busy: number;
  /** How bright the held chords are, in hertz. */
  readonly bright: number;
}

const CHARACTERS: Readonly<Record<Mood, Character>> = {
  dawn: { busy: 0.36, bright: 900 }, day: { busy: 0.4, bright: 1150 }, dusk: { busy: 0.3, bright: 760 }, night: { busy: 0.24, bright: 560 },
  rain: { busy: 0.24, bright: 520 }, space: { busy: 0.16, bright: 1300 }, sea: { busy: 0.16, bright: 420 },
};

/** Six notes that mean something has gone right. */
const FLOURISH = [62, 69, 74, 78, 81, 86] as const;

/** Music that is never the same twice, and never in a hurry. */
export class Score {
  mood: Mood = 'dawn';
  private readonly wave: PeriodicWave;
  private readonly tongue: AudioBuffer;
  private playing = false;
  private nextBeat = 0;
  private beat = 0;
  private chord = 0;
  private note: number | null = null;
  private harmony: Harmony = HARMONIES.dawn[0];
  private songFrom = -Infinity;
  private songLength = 0;

  constructor(private readonly room: Room) {
    const { context } = room;
    // Something between strings and a choir holding its breath.
    const harmonics = [0, 1, 0.52, 0.34, 0.3, 0.14, 0.1, 0.05, 0.04, 0.02];
    this.wave = new PeriodicWave(context, { real: harmonics.map(() => 0), imag: harmonics });
    this.tongue = room.draw([pluck(context.sampleRate)]);
  }

  start(): void {
    if (this.playing) return;
    this.playing = true;
    this.nextBeat = this.room.context.currentTime + 0.1;
    this.beat = 0;
  }

  /** Call often. Places whatever is due soon. */
  update(): void {
    if (!this.playing) return;
    const now = this.room.context.currentTime;
    // A tab that was asleep starts again from now, not from where it left off.
    if (this.nextBeat < now - 1) this.nextBeat = now;
    while (this.nextBeat < now + AHEAD) this.playBeat(this.nextBeat);
  }

  /** The long low swell as something enormous rises out of the clouds. */
  awaken(seconds: number): void {
    const at = this.room.context.currentTime;
    [26, 33, 38, 45, 50].forEach((n, i) => this.hold(n, at + i * 0.5, seconds, { level: 0.1, attack: seconds * 0.7, from: 90, to: 1500 }));
  }

  /** The moment its eyes open. */
  flourish(): void {
    const at = this.room.context.currentTime + 0.05;
    FLOURISH.forEach((n, i) => this.strike(n, at + i * 0.17, lerp(0.3, 0.5, i / FLOURISH.length)));
  }

  /** Follows Mossback's song with chords, from now. */
  accompany(seconds: number): void {
    this.songFrom = this.room.context.currentTime;
    this.songLength = seconds;
    this.beat = 0;
    this.nextBeat = this.songFrom;
  }

  private playBeat(at: number): void {
    const singing = at - this.songFrom < this.songLength;
    if (this.beat % BEATS_PER_CHORD === 0 || singing) this.changeChord(at, singing);
    const { busy } = CHARACTERS[this.mood];
    const strong = this.beat % 4 === 0;
    if (Math.random() < busy * (strong ? 1.5 : 0.85) * (singing ? 0.7 : 1)) {
      this.note = nextPluck(this.harmony, this.note, Math.random);
      this.strike(this.note, at + Math.random() * 0.04, lerp(0.1, 0.26, Math.random()));
    }
    this.beat++;
    this.nextBeat = at + BEAT;
  }

  private changeChord(at: number, singing: boolean): void {
    if (singing) {
      const harmony = songHarmony(at - this.songFrom);
      if (harmony === this.harmony) return;
      this.harmony = harmony;
    } else {
      const chords = HARMONIES[this.mood];
      this.chord = (this.chord + 1) % chords.length;
      this.harmony = chords[this.chord];
    }
    const seconds = singing ? 6.5 : BEATS_PER_CHORD * BEAT;
    const { bright } = CHARACTERS[this.mood];
    this.harmony.pad.forEach((n) => this.hold(n, at, seconds, { level: PAD_LEVEL, attack: singing ? 1.4 : 4.2, from: bright * 0.5, to: bright }));
  }

  /** A held note that swells and fades into the next. */
  private hold(note: number, at: number, seconds: number, { level, attack, from, to }: { readonly level: number; readonly attack: number; readonly from: number; readonly to: number }): void {
    const { context, music, echoes: { music: echo } } = this.room;
    const end = at + seconds + 5;
    const filter = new BiquadFilterNode(context, { type: 'lowpass', frequency: from, Q: 0.6 });
    const gain = new GainNode(context, { gain: 0 });
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.linearRampToValueAtTime(to, at + seconds * 0.7);
    filter.frequency.linearRampToValueAtTime(from, end);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + attack);
    gain.gain.setValueAtTime(level, at + Math.max(attack, seconds));
    gain.gain.linearRampToValueAtTime(0, end);
    [-7, 6].forEach((detune, i) => {
      const voice = new OscillatorNode(context, { frequency: noteHz(note), detune: detune + Math.random() * 3 });
      voice.setPeriodicWave(this.wave);
      voice.connect(new StereoPannerNode(context, { pan: i ? 0.5 : -0.5 })).connect(filter);
      voice.start(at);
      voice.stop(end);
    });
    filter.connect(gain).connect(music);
    gain.connect(new GainNode(context, { gain: 0.35 })).connect(echo);
  }

  private strike(note: number, at: number, level: number): void {
    const { context, music, echoes: { music: echo } } = this.room;
    const source = new AudioBufferSourceNode(context, { buffer: this.tongue, playbackRate: noteHz(note) / PLUCK_HZ });
    const gain = new GainNode(context, { gain: level });
    source.connect(gain).connect(new StereoPannerNode(context, { pan: Math.random() * 1.2 - 0.6 })).connect(music);
    gain.connect(new GainNode(context, { gain: 0.45 })).connect(echo);
    source.start(at);
  }
}
