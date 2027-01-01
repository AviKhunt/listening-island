import { lerp } from '../shared/math';

/** A face, as a handful of numbers. */
export interface Feeling {
  /** How far the upper lid is raised. */
  readonly upper: number;
  /** How far the lower lid is lowered. */
  readonly lower: number;
  /** Lids slanting: positive is tender, negative is stern. */
  readonly slant: number;
  /** Lower lid pushed up by a smile. */
  readonly squint: number;
  readonly brow: number;
  readonly worry: number;
  readonly smile: number;
  readonly pupil: number;
  /** Head tilted to one side, in radians. */
  readonly tilt: number;
}

export const FEELINGS = {
  calm: { upper: 0.46, lower: 0.48, slant: 0.22, squint: 0.12, brow: 0.05, worry: 0.3, smile: 0.45, pupil: 0.4, tilt: 0 },
  curious: { upper: 0.72, lower: 0.5, slant: 0.1, squint: 0, brow: 0.7, worry: 0.1, smile: 0.35, pupil: 0.62, tilt: 0.16 },
  delighted: { upper: 0.6, lower: 0.5, slant: 0.16, squint: 0.5, brow: 0.75, worry: 0.2, smile: 1, pupil: 0.68, tilt: 0.06 },
  tender: { upper: 0.44, lower: 0.46, slant: 0.45, squint: 0.3, brow: 0.2, worry: 0.55, smile: 0.7, pupil: 0.66, tilt: -0.1 },
  sad: { upper: 0.34, lower: 0.42, slant: 0.7, squint: 0, brow: 0.1, worry: 1, smile: -0.1, pupil: 0.55, tilt: -0.07 },
  thinking: { upper: 0.24, lower: 0.36, slant: 0, squint: 0.15, brow: 0.25, worry: 0.2, smile: 0.2, pupil: 0.3, tilt: 0.1 },
  surprised: { upper: 0.95, lower: 0.64, slant: 0, squint: 0, brow: 1, worry: 0.3, smile: 0.1, pupil: 0.24, tilt: 0 },
  sleepy: { upper: 0.16, lower: 0.34, slant: 0.2, squint: 0.1, brow: -0.2, worry: 0.2, smile: 0.35, pupil: 0.5, tilt: 0.03 },
  asleep: { upper: -0.34, lower: 0.3, slant: 0.2, squint: 0, brow: -0.3, worry: 0.2, smile: 0.3, pupil: 0.5, tilt: 0 },
} as const satisfies Record<string, Feeling>;

/** What a hand on its head does to its face. It is no feeling that words can bring about. */
export const BLISS: Feeling = { upper: -0.26, lower: 0.28, slant: 0.5, squint: 0.55, brow: 0.3, worry: 0.1, smile: 1, pupil: 0.6, tilt: 0.02 };

export type FeelingName = keyof typeof FEELINGS;

export const isFeeling = (name: string): name is FeelingName => name in FEELINGS;

export function mixFeelings(a: Feeling, b: Feeling, t: number): Feeling {
  return {
    upper: lerp(a.upper, b.upper, t),
    lower: lerp(a.lower, b.lower, t),
    slant: lerp(a.slant, b.slant, t),
    squint: lerp(a.squint, b.squint, t),
    brow: lerp(a.brow, b.brow, t),
    worry: lerp(a.worry, b.worry, t),
    smile: lerp(a.smile, b.smile, t),
    pupil: lerp(a.pupil, b.pupil, t),
    tilt: lerp(a.tilt, b.tilt, t),
  };
}
