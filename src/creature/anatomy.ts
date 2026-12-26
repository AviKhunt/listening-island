import { lerp, smoothstep } from '../shared/math';

/** Cross-section from the turf edge, out over the marginal plates and in under the belly: [radius, height]. */
export const PROFILE: readonly (readonly [number, number])[] = [
  [0.965, 0.5],
  [0.995, 0.1],
  [1.045, -0.9],
  [1.1, -2.0],
  [1.135, -2.9],
  [1.125, -3.6],
  [1.05, -4.3],
  [0.97, -5.2],
  [0.88, -7.0],
  [0.76, -9.2],
  [0.6, -11.2],
  [0.4, -12.6],
  [0.2, -13.2],
  [0.0, -13.4],
];

/** How low the belly hangs, from 0 in the middle of the shell to 1 below its rim. */
export function bellyAt(radius: number): number {
  const inner = PROFILE.findIndex(([r, y]) => y < -5 && r <= radius);
  const [[r0, y0], [r1, y1]] = [PROFILE[inner - 1], PROFILE[inner]];
  return lerp(y1, y0, (radius - r1) / (r0 - r1));
}

/** Where the neck begins. This and every other root lies inside the shell, or you could see into them from below. */
export const SHOULDER = { x: 0, y: -6, z: -24, girth: 3.4 } as const;

/** The share of the neck that is hidden in the shell, where it widens from its root. */
const HIDDEN = 0.12;

/** How far the neck's skin is from its middle, from 0 at the root to 1 at the skull. */
export function girthAt(along: number): number {
  const t = (along - HIDDEN) / (1 - HIDDEN);
  const tapered = lerp(lerp(7.4, 4.5, smoothstep(0, 0.42, t)), 3.95, smoothstep(0.78, 1, t));
  return lerp(SHOULDER.girth, tapered + 0.22 * Math.sin(t * 9 + 1), smoothstep(-HIDDEN, 0.06, t));
}

export interface Limb {
  readonly name: string;
  readonly at: readonly [number, number, number];
  readonly side: 1 | -1;
  readonly length: number;
  readonly chord: number;
  /** How far the tip trails behind the root. */
  readonly sweep: number;
  readonly beat: number;
  readonly lag: number;
}

/** Half the thickness of a flipper where it begins, and how much of its width it has there. */
export const LIMB_ROOT = { thick: 2.5, width: 0.62 } as const;

const FRONT = { length: 48, chord: 7.8, sweep: 29, beat: 0.33, lag: 0 } as const;
const REAR = { length: 20, chord: 5.0, sweep: 13, beat: 0.16, lag: 1.3 } as const;

export const LIMBS: readonly Limb[] = ([1, -1] as const).flatMap((side) => [
  { name: 'front flipper', at: [17 * side, -5.8, -25], side, ...FRONT } as const,
  { name: 'rear flipper', at: [12 * side, -5.6, 29], side, ...REAR } as const,
]);
