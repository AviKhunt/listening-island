import { clamp, lerp, smoothstep, TAU } from '../shared/math';
import { MURMUR_RATE } from '../voice/murmur';
import { noteHz } from './music';

export interface Sung {
  readonly note: number;
  readonly seconds: number;
  /** How open the mouth is, from a closed hum to a full "ah". */
  readonly open: number;
}

/** The only song Mossback knows. */
export const SONG: readonly Sung[] = [
  { note: 38, seconds: 2, open: 0.2 }, { note: 45, seconds: 2.4, open: 0.8 }, { note: 43, seconds: 0.8, open: 0.6 }, { note: 42, seconds: 0.8, open: 0.5 },
  { note: 43, seconds: 2, open: 0.7 }, { note: 40, seconds: 1.4, open: 0.4 }, { note: 38, seconds: 2.6, open: 0.3 },
  { note: 35, seconds: 2, open: 0.2 }, { note: 38, seconds: 1.4, open: 0.5 }, { note: 42, seconds: 2.6, open: 0.9 },
  { note: 40, seconds: 1.6, open: 0.6 }, { note: 45, seconds: 2.4, open: 1 },
  { note: 42, seconds: 1.4, open: 0.6 }, { note: 38, seconds: 4.2, open: 0.15 },
];

const HARMONICS = 22;
const GLIDE_SECONDS = 0.34;
const TAIL_SECONDS = 0.6;
const TARGET_PEAK = 0.45;
/** Resonances of a closed hum and of an open "ah", in a very long throat. */
const HUM = [240, 640, 1900] as const;
const AH = [560, 900, 2050] as const;
const WIDTH = [110, 150, 260] as const;
const LEVEL = [1, 0.55, 0.12] as const;

const resonance = (hz: number, open: number): number =>
  HUM.reduce((sum, low, k) => {
    const centre = lerp(low, AH[k], open);
    return sum + LEVEL[k] / (1 + ((hz - centre) / WIDTH[k]) ** 2);
  }, 0.02);

/** Pitch, openness and loudness at a moment, gliding from each note to the next. */
function shapeAt(notes: readonly Sung[], starts: readonly number[], t: number): { readonly hz: number; readonly open: number; readonly loud: number } {
  const i = Math.max(0, starts.findLastIndex((s) => s <= t));
  const now = notes[i];
  const before = notes[Math.max(0, i - 1)];
  const glide = smoothstep(0, GLIDE_SECONDS, t - starts[i]);
  const total = starts[starts.length - 1] + notes[notes.length - 1].seconds;
  const breath = 1 - 0.35 * (1 - smoothstep(0, 0.4, t - starts[i])) * (i > 0 ? 1 : 0);
  const loud = smoothstep(0, 0.9, t) * (1 - smoothstep(total - 1.6, total, t)) * breath * lerp(0.75, 1, now.open);
  return { hz: lerp(noteHz(before.note), noteHz(now.note), glide), open: lerp(before.open, now.open, glide), loud };
}

const CONTROL = 96;

/** Sings a melody by adding up the harmonics of a voice, each as loud as the throat lets it be. */
export function chant(notes: readonly Sung[]): Float32Array {
  const starts = notes.map((_, i) => notes.slice(0, i).reduce((n, s) => n + s.seconds, 0));
  const total = notes.reduce((n, s) => n + s.seconds, 0) + TAIL_SECONDS;
  const out = new Float32Array(Math.ceil(total * MURMUR_RATE));
  const gains = new Float32Array(HARMONICS);
  let phase = 0;
  for (let from = 0; from < out.length; from += CONTROL) {
    const t = from / MURMUR_RATE;
    const { hz, open, loud } = shapeAt(notes, starts, t);
    const pitch = hz * (1 + 0.007 * Math.sin(TAU * 4.3 * t) * clamp(t));
    const wanted = Array.from({ length: HARMONICS }, (_, k) => (loud * resonance(pitch * (k + 1), open)) / (k + 1) ** 0.7);
    for (let i = 0; i < CONTROL && from + i < out.length; i++) {
      phase = (phase + pitch / MURMUR_RATE) % 1;
      let v = 0;
      for (let k = 0; k < HARMONICS; k++) {
        gains[k] += (wanted[k] - gains[k]) * 0.004;
        v += Math.sin(TAU * phase * (k + 1)) * gains[k];
      }
      out[from + i] = v;
    }
  }
  const peak = out.reduce((m, v) => Math.max(m, Math.abs(v)), 1e-6);
  return out.map((v) => (v / peak) * TARGET_PEAK);
}
