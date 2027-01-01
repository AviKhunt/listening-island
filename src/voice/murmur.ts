import { breathe } from '../shared/breathe';
import { clamp, lerp, seeded, TAU } from '../shared/math';

/** Samples per second, the same as the neural voice so that both go through the same effects. */
export const MURMUR_RATE = 24000;

const SYLLABLE_SECONDS = 0.27;
const PAUSES: Readonly<Record<string, number>> = { ',': 0.2, ';': 0.25, ':': 0.25, '.': 0.38, '!': 0.38, '?': 0.38, '…': 0.55 };
/** Low, but not so low that small speakers lose it. */
const BASE_PITCH = 100;
/** How much of each breath the lips hold back, which thins the boom and lets the vowels through. */
const LIPS = 0.94;
/** The first three resonances of each vowel, lowered for a very long throat. */
const THROAT = 0.69;
const VOWELS: Readonly<Record<string, readonly [number, number, number]>> = {
  a: [700, 1120, 2440], e: [530, 1720, 2450], i: [390, 1900, 2550], o: [560, 860, 2400], u: [430, 1020, 2240], y: [400, 1850, 2500],
};
const WIDTHS = [95, 120, 170] as const;
const LOUDNESS = [1, 3.4, 3] as const;

function vowelsIn(word: string): string[] {
  const groups = word.toLowerCase().match(/[aeiouy]+/g) ?? [];
  const silent = groups.length > 1 && /[^aeiouyl]e$/.test(word.toLowerCase());
  const heard = silent ? groups.slice(0, -1) : groups;
  return heard.length ? heard.map((g) => g[0]) : ['u'];
}

const wordsIn = (text: string): string[] => text.match(/\p{L}[\p{L}'’]*|\d+|[,;:.!?…]/gu) ?? [];

export const syllablesIn = (text: string): number => wordsIn(text).reduce((n, w) => n + (/[\p{L}\d]/u.test(w) ? vowelsIn(w).length : 0), 0);

interface Note {
  readonly start: number;
  readonly length: number;
  readonly vowel: readonly [number, number, number];
  readonly pitch: number;
  /** Loudness carried over from the syllable before, so that words hold together. */
  readonly joined: boolean;
}

/** Lays the syllables out in time, with a tune that falls towards the end of each sentence. */
function score(text: string, random: () => number): { readonly notes: readonly Note[]; readonly seconds: number } {
  const notes: Note[] = [];
  const total = Math.max(1, syllablesIn(text));
  let at = 0.04;
  for (const word of wordsIn(text)) {
    if (word in PAUSES) {
      at += PAUSES[word];
      continue;
    }
    vowelsIn(word).forEach((vowel, i) => {
      const length = SYLLABLE_SECONDS * lerp(0.85, 1.25, random());
      const fall = lerp(1.12, 0.86, notes.length / total);
      notes.push({ start: at, length, vowel: VOWELS[vowel] ?? VOWELS.u, pitch: BASE_PITCH * fall * lerp(0.92, 1.12, random()), joined: i > 0 });
      at += length;
    });
    at += 0.03;
  }
  return { notes, seconds: at + 0.12 };
}

/** A two-pole resonance, tuned afresh as the mouth changes shape. */
class Resonance {
  private a = 0;
  private b = 0;
  private gain = 0;
  private y1 = 0;
  private y2 = 0;

  tune(frequency: number, width: number): void {
    const r = Math.exp((-Math.PI * width) / MURMUR_RATE);
    this.a = 2 * r * Math.cos((TAU * frequency) / MURMUR_RATE);
    this.b = -r * r;
    this.gain = (1 - r * r) * 0.5;
  }

  next(x: number): number {
    const y = this.gain * x + this.a * this.y1 + this.b * this.y2;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }
}

const OPEN = 0.42;
const SHUT = 0.56;
/** One puff of breath: the throat opens slowly and snaps shut, which is what makes a voice sound like one. */
const puff = (phase: number): number => (phase < OPEN ? (1 - Math.cos((Math.PI * phase) / OPEN)) / 2 : phase < SHUT ? Math.cos((Math.PI / 2) * ((phase - OPEN) / (SHUT - OPEN))) : 0);

const swell = (t: number, joined: boolean): number => Math.sin(Math.PI * clamp(joined ? lerp(0.18, 1, t) : t)) ** 0.7;

/** Sings one note after another, without a seam between them. */
class Singer {
  private readonly throat = WIDTHS.map(() => new Resonance());
  private phase = 0;
  private before = 0;

  constructor(private readonly random: () => number) {}

  sing(note: Note, out: Float32Array): void {
    const from = Math.floor(note.start * MURMUR_RATE);
    const count = Math.floor(note.length * MURMUR_RATE);
    this.throat.forEach((r, k) => r.tune(note.vowel[k] * THROAT, WIDTHS[k]));
    for (let i = 0; i < count && from + i < out.length; i++) {
      const t = i / count;
      const wobble = 1 + 0.012 * Math.sin((TAU * 4.6 * (from + i)) / MURMUR_RATE);
      this.phase = (this.phase + (note.pitch * lerp(1.03, 0.97, t) * wobble) / MURMUR_RATE) % 1;
      const breath = puff(this.phase) + (this.random() - 0.5) * 0.03;
      const x = breath - this.before * LIPS;
      this.before = breath;
      const y = this.throat.reduce((sum, r, k) => sum + r.next(x) * LOUDNESS[k], 0);
      out[from + i] += y * swell(t, note.joined);
    }
  }
}

const TARGET_PEAK = 0.3;

/** Hums the rhythm of a sentence. Not words, but unmistakably somebody speaking. */
export async function murmur(text: string, seed: number): Promise<Float32Array> {
  const random = seeded(seed);
  const { notes, seconds } = score(text, random);
  const out = new Float32Array(Math.ceil(seconds * MURMUR_RATE));
  const singer = new Singer(random);
  for (const note of notes) {
    singer.sing(note, out);
    await breathe();
  }
  const peak = out.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-6);
  return out.map((v) => (v / peak) * TARGET_PEAK);
}
