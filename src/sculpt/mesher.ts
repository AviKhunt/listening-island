import { clamp } from '../shared/math';
import type { Field } from './sdf';

export interface Box {
  readonly min: readonly [number, number, number];
  readonly max: readonly [number, number, number];
}

export interface Sculpture {
  readonly position: Float32Array;
  readonly normal: Float32Array;
  /** 1 in the open, towards 0 in creases. */
  readonly ao: Float32Array;
  readonly index: Uint32Array;
}

const BLOCK = 4;
/** Smooth blends can make a field change slightly faster than distance does. */
const STEEPEST = 1.7;
const PROBE = 0.02;
const AO_TAPS = [0.12, 0.3, 0.65, 1.2, 2.0] as const;

/** Samples of the field on a regular grid, taken only where the surface can be. */
class Lattice {
  readonly size: readonly [number, number, number];
  readonly values: Float32Array;
  readonly blocks: (readonly [number, number, number])[] = [];

  constructor(private readonly field: Field, private readonly box: Box, readonly cell: number) {
    const count = (axis: 0 | 1 | 2) => Math.ceil((box.max[axis] - box.min[axis]) / cell / BLOCK) * BLOCK + 1;
    this.size = [count(0), count(1), count(2)];
    this.values = new Float32Array(this.size[0] * this.size[1] * this.size[2]).fill(NaN);
    this.sample();
  }

  at = (i: number, j: number, k: number): number => (k * this.size[1] + j) * this.size[0] + i;
  place = (i: number, axis: 0 | 1 | 2): number => this.box.min[axis] + i * this.cell;

  private sample(): void {
    const reach = (Math.sqrt(3) / 2) * BLOCK * this.cell * STEEPEST;
    const half = BLOCK / 2;
    for (let k = 0; k < this.size[2] - 1; k += BLOCK)
      for (let j = 0; j < this.size[1] - 1; j += BLOCK)
        for (let i = 0; i < this.size[0] - 1; i += BLOCK) {
          const centre = this.field(this.place(i + half, 0), this.place(j + half, 1), this.place(k + half, 2));
          if (Math.abs(centre) > reach) continue;
          this.blocks.push([i, j, k]);
          this.fill(i, j, k);
        }
  }

  private fill(i0: number, j0: number, k0: number): void {
    for (let k = k0; k <= k0 + BLOCK; k++)
      for (let j = j0; j <= j0 + BLOCK; j++)
        for (let i = i0; i <= i0 + BLOCK; i++) {
          const n = this.at(i, j, k);
          if (Number.isNaN(this.values[n])) this.values[n] = this.field(this.place(i, 0), this.place(j, 1), this.place(k, 2));
        }
  }
}

const CORNERS: readonly (readonly [number, number, number])[] = Array.from({ length: 8 }, (_, c) => [c & 1, (c >> 1) & 1, (c >> 2) & 1] as const);
const EDGES: readonly (readonly [number, number])[] = CORNERS.flatMap((_, a) =>
  [1, 2, 4].filter((bit) => !(a & bit)).map((bit) => [a, a | bit] as const),
);

/** Average of where the surface crosses the cell's edges, or null if it does not. */
function crossing(lattice: Lattice, i: number, j: number, k: number): [number, number, number] | null {
  const v = CORNERS.map(([x, y, z]) => lattice.values[lattice.at(i + x, j + y, k + z)]);
  const sum: [number, number, number] = [0, 0, 0];
  let count = 0;
  for (const [a, b] of EDGES) {
    if (v[a] < 0 === v[b] < 0) continue;
    const t = v[a] / (v[a] - v[b]);
    for (let axis = 0; axis < 3; axis++) sum[axis] += CORNERS[a][axis] + (CORNERS[b][axis] - CORNERS[a][axis]) * t;
    count++;
  }
  if (count === 0) return null;
  return [lattice.place(i + sum[0] / count, 0), lattice.place(j + sum[1] / count, 1), lattice.place(k + sum[2] / count, 2)];
}

function gradient(field: Field, x: number, y: number, z: number): readonly [number, number, number, number] {
  const gx = field(x + PROBE, y, z) - field(x - PROBE, y, z);
  const gy = field(x, y + PROBE, z) - field(x, y - PROBE, z);
  const gz = field(x, y, z + PROBE) - field(x, y, z - PROBE);
  const length = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
  return [gx / length, gy / length, gz / length, length / (2 * PROBE)];
}

/** Slides a point onto the true surface, never further than one cell. */
function settle(field: Field, p: [number, number, number], cell: number): [number, number, number] {
  let [x, y, z] = p;
  for (let pass = 0; pass < 2; pass++) {
    const [nx, ny, nz, steepness] = gradient(field, x, y, z);
    const move = clamp(field(x, y, z) / Math.max(steepness, 0.3), -cell * 0.5, cell * 0.5);
    x -= nx * move;
    y -= ny * move;
    z -= nz * move;
  }
  return [x, y, z];
}

function openness(field: Field, p: readonly number[], n: readonly number[]): number {
  let hidden = 0;
  let weight = 0.5;
  for (const h of AO_TAPS) {
    const d = field(p[0] + n[0] * h, p[1] + n[1] * h, p[2] + n[2] * h);
    hidden += weight * clamp((h - d) / h);
    weight *= 0.72;
  }
  return clamp(1 - hidden * 0.62);
}

/** Turns a solid into a smooth, watertight mesh (surface nets). */
export function sculpt(field: Field, box: Box, cell: number): Sculpture {
  const lattice = new Lattice(field, box, cell);
  const [nx, ny, nz] = lattice.size;
  const vertexOf = new Int32Array(nx * ny * nz).fill(-1);
  const position: number[] = [];
  const normal: number[] = [];
  const ao: number[] = [];
  const index: number[] = [];

  const eachCell = (visit: (i: number, j: number, k: number) => void): void =>
    lattice.blocks.forEach(([i0, j0, k0]) => {
      for (let k = k0; k < k0 + BLOCK; k++) for (let j = j0; j < j0 + BLOCK; j++) for (let i = i0; i < i0 + BLOCK; i++) visit(i, j, k);
    });

  eachCell((i, j, k) => {
    const rough = crossing(lattice, i, j, k);
    if (!rough) return;
    const p = settle(field, rough, cell);
    const n = gradient(field, p[0], p[1], p[2]);
    vertexOf[lattice.at(i, j, k)] = position.length / 3;
    position.push(p[0], p[1], p[2]);
    normal.push(n[0], n[1], n[2]);
    ao.push(openness(field, p, n));
  });

  const steps = [1, nx, nx * ny] as const;
  eachCell((i, j, k) => {
    const here = lattice.at(i, j, k);
    const inside = lattice.values[here] < 0;
    const place = [i, j, k];
    for (let axis = 0; axis < 3; axis++) {
      const b = (axis + 1) % 3;
      const c = (axis + 2) % 3;
      if (place[b] === 0 || place[c] === 0) continue;
      const other = lattice.values[here + steps[axis]];
      if (inside === other < 0) continue;
      const q = [here, here - steps[b], here - steps[b] - steps[c], here - steps[c]].map((n) => vertexOf[n]);
      if (q.some((v) => v < 0)) continue;
      if (inside) index.push(q[0], q[1], q[2], q[0], q[2], q[3]);
      else index.push(q[0], q[2], q[1], q[0], q[3], q[2]);
    }
  });
  return { position: new Float32Array(position), normal: new Float32Array(normal), ao: new Float32Array(ao), index: new Uint32Array(index) };
}
