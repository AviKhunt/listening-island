import { clamp, damp, wrapDelta } from '../shared/math';
import { SEASONS, WONDERS, type Weather, type Wonder, type World } from './state';

/** The weather as numbers, part-way between what it was and what was asked for. */
export interface Air {
  readonly hour: number;
  /** Hours passing per second right now. */
  readonly pace: number;
  readonly overcast: number;
  readonly storm: number;
  readonly mist: number;
  readonly rain: number;
  readonly snowfall: number;
  readonly wind: number;
  /** Snow lying on the ground. */
  readonly snow: number;
  readonly wet: number;
  readonly season: readonly [number, number, number, number];
  readonly wonders: Readonly<Record<Wonder, number>>;
  readonly space: number;
  readonly sea: number;
}

type Skies = Pick<Air, 'overcast' | 'storm' | 'mist' | 'rain' | 'snowfall' | 'wind'>;

const SKIES: Record<Weather, Skies> = {
  clear: { overcast: 0, storm: 0, mist: 0, rain: 0, snowfall: 0, wind: 0.5 },
  cloudy: { overcast: 0.8, storm: 0, mist: 0.06, rain: 0, snowfall: 0, wind: 0.65 },
  mist: { overcast: 0.3, storm: 0, mist: 1, rain: 0, snowfall: 0, wind: 0.22 },
  rain: { overcast: 0.88, storm: 0.15, mist: 0.12, rain: 0.75, snowfall: 0, wind: 0.75 },
  storm: { overcast: 1, storm: 1, mist: 0.1, rain: 1, snowfall: 0, wind: 1.4 },
  snow: { overcast: 0.62, storm: 0, mist: 0.18, rain: 0, snowfall: 1, wind: 0.36 },
};
const CALM = SKIES.clear;

const FASTEST_HOURS_PER_SECOND = 2.6;
/** Asking for slightly earlier rewinds; anything more waits for the sun to come round. */
const REWIND_LIMIT = 2.2;
const ARRIVED = 0.04;
const DRIFTING_PACE = 0.42;

const seasonWeights = (world: World): Air['season'] => SEASONS.map((s) => (s === world.season ? 1 : 0)) as unknown as Air['season'];

const lyingSnow = (world: World): number => (world.realm !== 'sky' ? 0 : world.weather === 'snow' ? 1 : world.season === 'winter' ? 0.72 : 0);

export function airOf(world: World): Air {
  const skies = world.realm === 'sky' ? SKIES[world.weather] : CALM;
  return {
    ...skies,
    hour: world.hour,
    pace: 0,
    snow: lyingSnow(world),
    wet: skies.rain > 0 ? 1 : 0,
    season: seasonWeights(world),
    wonders: Object.fromEntries(WONDERS.map((w) => [w, world.wonders[w] ? 1 : 0])) as Record<Wonder, number>,
    space: world.realm === 'space' ? 1 : 0,
    sea: world.realm === 'sea' ? 1 : 0,
  };
}

function passTime(air: Air, target: number, dt: number): Pick<Air, 'hour' | 'pace'> {
  const signed = wrapDelta(air.hour, target, 24);
  const forward = ((target - air.hour) % 24 + 24) % 24;
  if (Math.abs(signed) < ARRIVED) return { hour: target, pace: 0 };
  const rewind = signed < 0 && -signed < REWIND_LIMIT;
  const left = rewind ? signed : forward;
  const wanted = Math.sign(left) * clamp(Math.abs(left) * 0.85, 0.06, FASTEST_HOURS_PER_SECOND);
  const pace = damp(air.pace, wanted, 2.4, dt);
  const move = Math.abs(pace * dt) > Math.abs(left) ? left : pace * dt;
  return { hour: ((air.hour + move) % 24 + 24) % 24, pace };
}

/** One frame closer to the world as wished for. */
export function advance(air: Air, world: World, dt: number, realmPace = DRIFTING_PACE): Air {
  const goal = airOf(world);
  const ease = (from: number, to: number, rate: number) => damp(from, to, rate, dt);
  const raw = air.season.map((v, i) => ease(v, goal.season[i], 0.42));
  const total = raw.reduce((sum, v) => sum + v, 0) || 1;
  const wetting = goal.wet > air.wet ? 0.28 : 0.09;
  const snowing = goal.snow > air.snow ? 0.1 : 0.16;
  return {
    ...passTime(air, goal.hour, dt),
    overcast: ease(air.overcast, goal.overcast, 0.5),
    storm: ease(air.storm, goal.storm, 0.42),
    mist: ease(air.mist, goal.mist, 0.4),
    rain: ease(air.rain, goal.rain, goal.rain > air.rain ? 0.36 : 0.7),
    snowfall: ease(air.snowfall, goal.snowfall, 0.5),
    wind: ease(air.wind, goal.wind, 0.5),
    snow: ease(air.snow, goal.snow, snowing),
    wet: ease(air.wet, goal.wet, wetting),
    season: raw.map((v) => v / total) as unknown as Air['season'],
    wonders: Object.fromEntries(WONDERS.map((w) => [w, ease(air.wonders[w], goal.wonders[w], 0.55)])) as Record<Wonder, number>,
    space: ease(air.space, goal.space, realmPace),
    sea: ease(air.sea, goal.sea, realmPace),
  };
}
