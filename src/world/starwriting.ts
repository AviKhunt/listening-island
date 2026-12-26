import { seeded } from '../shared/math';

export interface Ink {
  readonly width: number;
  readonly height: number;
  readonly inked: (x: number, y: number) => boolean;
}

type Point = readonly [number, number];
type Direction = readonly [number, number, number];

/** Picks evenly spread points inside the ink, so letters stay legible with few stars. */
export function scatterInk(ink: Ink, wanted: number, seed: number): Point[] {
  const cells: Point[] = [];
  for (let y = 0; y < ink.height; y++) for (let x = 0; x < ink.width; x++) if (ink.inked(x, y)) cells.push([x, y]);
  if (cells.length === 0) return [];
  const rand = seeded(seed);
  // Each star claims its share of the ink, less a little so the packing can finish.
  const gap = Math.sqrt(cells.length / wanted) * 0.78;
  const size = Math.max(gap, 0.5);
  const grid = new Map<string, Point[]>();
  const key = (x: number, y: number) => `${Math.floor(x / size)},${Math.floor(y / size)}`;
  const crowded = (x: number, y: number): boolean => {
    const cx = Math.floor(x / size);
    const cy = Math.floor(y / size);
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      if (grid.get(`${cx + i},${cy + j}`)?.some(([px, py]) => Math.hypot(px - x, py - y) < gap)) return true;
    }
    return false;
  };
  const points: Point[] = [];
  const attempts = wanted * 40;
  for (let i = 0; i < attempts && points.length < wanted; i++) {
    const [cx, cy] = cells[Math.floor(rand() * cells.length)];
    const [x, y] = [cx + rand() * 0.98, cy + rand() * 0.98];
    if (crowded(x, y)) continue;
    const point: Point = [x, y];
    points.push(point);
    grid.set(key(x, y), [...(grid.get(key(x, y)) ?? []), point]);
  }
  return points;
}

/** The tallest a line may stand, in radians. Short names get all of it. */
const LINE_HEIGHT = 0.62;
export const WIDEST = 1.35;
/** How high above the horizon the writing hangs, in radians. */
export const ELEVATION = 0.66;

/** Places flat points on the dome of the sky, wrapped gently round the visitor. */
export function layoutStars(points: readonly Point[], width: number, height: number, widest = WIDEST): Direction[] {
  const scale = Math.min(LINE_HEIGHT / height, widest / width);
  return points.map(([x, y]) => {
    const azimuth = (x - width / 2) * scale;
    const elevation = ELEVATION - (y - height / 2) * scale;
    const flat = Math.cos(elevation);
    return [Math.sin(azimuth) * flat, Math.sin(elevation), -Math.cos(azimuth) * flat];
  });
}
