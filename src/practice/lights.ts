import type { Wish } from '../world/state';

const DUSK = 19.4;
/** Where every try begins: at home, in the last light. */
export const DIMMED: readonly Wish[] = [{ kind: 'calm' }, { kind: 'view', view: 'stand' }, { kind: 'time', hour: DUSK }];

/** What comes to listen once somebody has been speaking for this many seconds. */
const LISTENERS: readonly (readonly [number, Wish])[] = [
  [10, { kind: 'summon', wonder: 'fireflies', on: true }],
  [30, { kind: 'summon', wonder: 'lanterns', on: true }],
  [60, { kind: 'summon', wonder: 'aurora', on: true }],
  [105, { kind: 'summon', wonder: 'meteors', on: true }],
];

/** What changes in the sky between two moments of a speech. */
export const lightsBetween = (before: number, now: number): readonly Wish[] => LISTENERS.filter(([at]) => at > before && at <= now).map(([, wish]) => wish);
