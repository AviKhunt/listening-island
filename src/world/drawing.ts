import { clamp, lerp, seeded } from '../shared/math';

/** Where to look in the sky, as a vector of length one. */
export type Direction = readonly [number, number, number];
/** Lines that somebody drew on the sky without lifting their finger. */
export type Drawing = readonly (readonly Direction[])[];

const SEED = 41;
/** Enough for a line that looks drawn and not dotted. */
const STARS_PER_RADIAN = 420;
const FEWEST = 24;
/** As many as leave their places to write. */
const MOST = 1500;
/** How far a star may lie beside the line, in radians. */
const BESIDE = 0.006;
/** Sky that is left above a drawing on a picture, and how low and how high a picture of it may look, all in radians. */
const [SKY_ABOVE, LOWEST_LOOK, HIGHEST_LOOK] = [0.07, 0.15, 0.75];

interface Stretch {
  readonly from: Direction;
  readonly to: Direction;
  /** Where it begins, measured along everything that was drawn, and how long it is. */
  readonly start: number;
  readonly length: number;
}

const between = ([ax, ay, az]: Direction, [bx, by, bz]: Direction): number => Math.hypot(ax - bx, ay - by, az - bz);

function onTheDome(x: number, y: number, z: number): Direction {
  const length = Math.hypot(x, y, z) || 1;
  return [x / length, y / length, z / length];
}

/** Every line cut into straight pieces, one behind the other. A dot is a piece without any length. */
function stretchesOf(drawing: Drawing): readonly Stretch[] {
  const pairs = drawing.flatMap((line) => (line.length === 1 ? [[line[0], line[0]] as const] : line.slice(1).map((to, i) => [line[i], to] as const)));
  let start = 0;
  return pairs.map(([from, to]) => {
    const stretch = { from, to, start, length: between(from, to) };
    start += stretch.length;
    return stretch;
  });
}

/** The places the stars go to, spread evenly along everything that was drawn. */
export function starsAlong(drawing: Drawing): readonly Direction[] {
  const stretches = stretchesOf(drawing);
  const last = stretches.at(-1);
  if (!last) return [];
  const rand = seeded(SEED);
  const whole = last.start + last.length;
  const dots = stretches.filter(({ length }) => length === 0);
  const aside = (): number => (rand() + rand() - 1) * BESIDE;
  const near = ([x, y, z]: Direction): Direction => onTheDome(x + aside(), y + aside(), z + aside());
  const count = whole === 0 ? 0 : clamp(Math.round(whole * STARS_PER_RADIAN), FEWEST, MOST - Math.min(dots.length, MOST / FEWEST / 2) * FEWEST);
  const alongLines = Array.from({ length: count }, (_, i) => {
    const at = ((i + rand()) / count) * whole;
    const { from, to, start, length } = stretches.findLast((stretch) => stretch.start <= at && stretch.length > 0) ?? last;
    const t = length === 0 ? 0 : clamp((at - start) / length);
    return near([lerp(from[0], to[0], t), lerp(from[1], to[1], t), lerp(from[2], to[2], t)]);
  });
  const inDots = dots.slice(0, MOST / FEWEST / 2).flatMap(({ from }) => Array.from({ length: FEWEST }, () => near(from)));
  return [...alongLines, ...inDots];
}

/** How far up to look for a picture that has all of the drawing on it, and as much as possible of what is below. `half` is half of what the lens sees from top to bottom, in radians. */
export function pitchFor(drawing: Drawing, half: number): number {
  const top = Math.max(...drawing.flat().map(([, y]) => Math.asin(clamp(y, -1, 1))));
  return clamp(top + SKY_ABOVE - half, LOWEST_LOOK, HIGHEST_LOOK);
}
