import { clamp, fbm2, length2, lerp, smoothstep } from '../shared/math';

/**
 * The ground is a turtle's shell. Its plates (scutes) sit where a real sea
 * turtle's do: five along the spine and four on each side. The walking paths
 * are the seams between them, which only makes sense once you see it from above.
 *
 * -z is towards the head, +z towards the tail, y is up, one unit is a metre.
 */
/** A place on the shell, seen from above. */
export interface Spot {
  readonly x: number;
  readonly z: number;
}

export const RIM = { x: 34, z: 44 } as const;
export const POND = { x: 13.5, z: -15.5, rx: 8.2, rz: 6.2, depth: 1.5 } as const;
export const HILL = { x: 0, z: 15, radius: 13, height: 6.2 } as const;
export const SPAWN = { x: -2.5, z: -24 } as const;

const DOME = 8.6;
const PATH_WIDTH = 1.15;

interface Site {
  readonly x: number;
  readonly z: number;
}

const SPINE: readonly Site[] = [-33, -17, 0, 17, 33].map((z) => ({ x: 0, z }));
const SIDE: readonly Site[] = [
  { x: 18, z: -25 },
  { x: 21, z: -8 },
  { x: 20, z: 9 },
  { x: 15, z: 25 },
];
const SITES: readonly Site[] = [...SPINE, ...SIDE, ...SIDE.map((s) => ({ x: -s.x, z: s.z }))];

/** The line halfway between two plates: the way across it, and how far along that way it lies. */
interface Seam {
  readonly x: number;
  readonly z: number;
  readonly at: number;
}

/** For each plate, its seams with all the others. Worked out once, because the ground is asked about a million times. */
const SEAMS: readonly (readonly Seam[])[] = SITES.map((a) =>
  SITES.filter((b) => b !== a).map((b) => {
    const apart = length2(b.x - a.x, b.z - a.z);
    const [x, z] = [(b.x - a.x) / apart, (b.z - a.z) / apart];
    return { x, z, at: ((a.x + b.x) / 2) * x + ((a.z + b.z) / 2) * z };
  }),
);

export interface Scute {
  /** Which plate this point belongs to. */
  readonly id: number;
  /** Distance to the nearest seam, in metres. */
  readonly edge: number;
}

export function scuteAt(x: number, z: number): Scute {
  let id = 0;
  let nearest = Infinity;
  for (let i = 0; i < SITES.length; i++) {
    const d = (x - SITES[i].x) ** 2 + (z - SITES[i].z) ** 2;
    if (d < nearest) {
      nearest = d;
      id = i;
    }
  }
  let edge = Infinity;
  for (const seam of SEAMS[id]) edge = Math.min(edge, seam.at - seam.x * x - seam.z * z);
  return { id, edge: Math.max(0, edge) };
}

/** Half-width of the shell at z: broad at the shoulders, narrower at the tail. */
export const halfWidthAt = (z: number): number => RIM.x * (1 - 0.2 * smoothstep(-6, RIM.z, z));

/** 0 at the centre of the shell, 1 at its rim. */
export const radiusAt = (x: number, z: number): number => length2(x / halfWidthAt(z), z / RIM.z);

/** Elliptical distance from the pond's centre: 1 is the shoreline. */
export const pondRadiusAt = (x: number, z: number): number => {
  const wobble = 1 + 0.1 * Math.sin(Math.atan2(z - POND.z, x - POND.x) * 3 + 0.7);
  return length2((x - POND.x) / POND.rx, (z - POND.z) / POND.rz) / wobble;
};

function drylandAt(x: number, z: number): number {
  const r = Math.min(radiusAt(x, z), 1.05);
  const dome = DOME * (1 - r ** 3);
  const hillDistance = length2(x - HILL.x, (z - HILL.z) * 0.9) / HILL.radius;
  const hill = HILL.height * Math.exp(-hillDistance * hillDistance * 1.6);
  const { edge } = scuteAt(x, z);
  const plate = lerp(-0.45, 0.55, smoothstep(0, 5.5, edge));
  const rolls = (fbm2(x * 0.09 + 40, z * 0.09 + 11, 3) - 0.5) * 1.5;
  const rimFade = smoothstep(1.02, 0.86, r);
  return dome + (hill + plate + rolls) * rimFade;
}

const BANK = 0.28;
/** Height of the pond's surface. The land around it is levelled to meet it. */
export const WATER_LEVEL = drylandAt(POND.x, POND.z) - 0.75;

export function heightAt(x: number, z: number): number {
  const land = drylandAt(x, z);
  const pond = pondRadiusAt(x, z);
  if (pond > 1.9) return land;
  const shore = lerp(WATER_LEVEL + BANK, land, smoothstep(1.02, 1.9, pond));
  const bed = WATER_LEVEL - POND.depth * smoothstep(1.0, 0.35, pond);
  return lerp(bed, shore, smoothstep(0.86, 1.04, pond));
}

export const waterDepthAt = (x: number, z: number): number =>
  pondRadiusAt(x, z) < 1.1 ? Math.max(0, WATER_LEVEL - heightAt(x, z)) : 0;

export function normalAt(x: number, z: number, step = 0.2): readonly [number, number, number] {
  const dx = heightAt(x + step, z) - heightAt(x - step, z);
  const dz = heightAt(x, z + step) - heightAt(x, z - step);
  const length = Math.hypot(dx, 2 * step, dz);
  return [-dx / length, (2 * step) / length, -dz / length];
}

/** 1 on a path, 0 on open ground. Paths fade out before the rim. */
export function pathAt(x: number, z: number): number {
  const wander = (fbm2(x * 0.35, z * 0.35, 2) - 0.5) * 0.7;
  const seam = smoothstep(PATH_WIDTH, PATH_WIDTH * 0.35, scuteAt(x, z).edge + wander);
  return seam * smoothstep(0.97, 0.88, radiusAt(x, z)) * smoothstep(1.15, 1.5, pondRadiusAt(x, z));
}

const EDGE_OF_WALKING = 0.955;
const WADING_DEPTH = 0.45;

export const isStandable = (x: number, z: number): boolean =>
  radiusAt(x, z) < EDGE_OF_WALKING && waterDepthAt(x, z) < WADING_DEPTH;

/** Slides a blocked step along the obstacle instead of stopping dead. */
export function step(x: number, z: number, dx: number, dz: number): readonly [number, number] {
  if (isStandable(x + dx, z + dz)) return [x + dx, z + dz];
  if (isStandable(x + dx, z)) return [x + dx, z];
  if (isStandable(x, z + dz)) return [x, z + dz];
  return [x, z];
}

/** Lushness for planting, 0..1: none on paths, in water or at the rim. */
export function meadowAt(x: number, z: number): number {
  const r = radiusAt(x, z);
  if (r > 0.985) return 0;
  const dry = smoothstep(1.04, 1.16, pondRadiusAt(x, z));
  return clamp((1 - pathAt(x, z) * 1.15) * dry * smoothstep(0.985, 0.955, r));
}
