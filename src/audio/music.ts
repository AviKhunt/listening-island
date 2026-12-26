import { isNight, type World } from '../world/state';

/** A chord, and the notes that sound well over it. Notes are numbered as on a keyboard, with 60 as middle C. */
export interface Harmony {
  readonly pad: readonly number[];
  /** Pitch classes, 0 to 11, counted from C. */
  readonly scale: readonly number[];
}

export type Mood = 'dawn' | 'day' | 'dusk' | 'night' | 'rain' | 'space' | 'sea';

const D_MAJOR = [2, 4, 6, 7, 9, 11, 1] as const;
const D_LYDIAN = [2, 4, 6, 8, 9, 11, 1] as const;
const E_MINOR = [4, 6, 7, 9, 11, 0, 2] as const;
const D_MINOR = [2, 4, 5, 7, 9, 10, 0] as const;

const over = (scale: readonly number[], chords: readonly (readonly number[])[]): readonly Harmony[] => chords.map((pad) => ({ pad, scale }));

export const HARMONIES: Readonly<Record<Mood, readonly Harmony[]>> = {
  dawn: over(D_MAJOR, [[38, 50, 57, 64, 66], [43, 50, 59, 62, 66], [35, 47, 54, 62, 69], [33, 45, 57, 62, 64]]),
  day: over(D_LYDIAN, [[38, 50, 57, 62, 66], [40, 52, 56, 62, 66], [38, 50, 57, 64, 68], [33, 45, 57, 61, 64]]),
  dusk: over(D_MAJOR, [[35, 47, 54, 61, 62], [43, 47, 54, 57, 62], [42, 50, 57, 62, 66], [33, 45, 52, 59, 62]]),
  night: over(E_MINOR, [[40, 47, 54, 55, 62], [36, 48, 55, 59, 66], [43, 50, 55, 59, 66], [35, 47, 54, 57, 62]]),
  rain: over(D_MINOR, [[38, 45, 53, 60, 64], [34, 46, 53, 57, 62], [41, 48, 53, 57, 64], [36, 48, 55, 62, 64]]),
  space: over(D_LYDIAN, [[26, 38, 45, 52, 57], [33, 45, 52, 59, 64], [26, 38, 45, 56, 61], [28, 40, 47, 54, 59]]),
  sea: over(E_MINOR, [[28, 40, 47, 54, 59], [36, 43, 50, 54, 59], [33, 45, 52, 55, 59], [28, 40, 50, 55, 62]]),
};

export function moodOf(world: World): Mood {
  if (world.realm !== 'sky') return world.realm;
  if (world.weather === 'rain' || world.weather === 'storm') return 'rain';
  if (isNight(world.hour)) return 'night';
  if (world.hour < 9) return 'dawn';
  return world.hour < 16.8 ? 'day' : 'dusk';
}

export const noteHz = (note: number): number => 440 * 2 ** ((note - 69) / 12);

const LOWEST_PLUCK = 60;
const HIGHEST_PLUCK = 90;
const START = 74;

const plucks = ({ scale }: Harmony): number[] =>
  Array.from({ length: HIGHEST_PLUCK - LOWEST_PLUCK + 1 }, (_, i) => LOWEST_PLUCK + i).filter((n) => scale.includes(n % 12) && n % 12 !== scale[6]);

/** Wanders up and down the scale, drawn gently back to the middle. */
export function nextPluck(harmony: Harmony, previous: number | null, random: () => number): number {
  const notes = plucks(harmony);
  const from = previous ?? START;
  const nearest = notes.reduce((best, n, i) => (Math.abs(n - from) < Math.abs(notes[best] - from) ? i : best), 0);
  const homeward = (START - from) / 40;
  const step = Math.round((random() - 0.5 + homeward) * 5) || (random() < 0.5 ? 1 : -1);
  return notes[Math.min(notes.length - 1, Math.max(0, nearest + step))];
}

const SONG_CHORDS: readonly { readonly until: number; readonly harmony: Harmony }[] = [
  { until: 6, harmony: { pad: [38, 50, 57, 62, 66], scale: D_MAJOR } },
  { until: 12, harmony: { pad: [43, 50, 55, 59, 66], scale: D_MAJOR } },
  { until: 18, harmony: { pad: [35, 47, 54, 62, 66], scale: D_MAJOR } },
  { until: 22, harmony: { pad: [33, 45, 57, 61, 64], scale: D_MAJOR } },
  { until: Infinity, harmony: { pad: [38, 45, 54, 62, 69], scale: D_MAJOR } },
];

/** The chord under the song, so many seconds after it began. */
export const songHarmony = (seconds: number): Harmony => (SONG_CHORDS.find((c) => seconds < c.until) ?? SONG_CHORDS[SONG_CHORDS.length - 1]).harmony;
