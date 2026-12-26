export const clamp = (v: number, lo = 0, hi = 1): number => Math.min(hi, Math.max(lo, v));
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const TAU = Math.PI * 2;

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/** The length of a flat vector. `Math.hypot` takes ten times as long, to guard against numbers far larger than any here. */
export const length2 = (x: number, y: number): number => Math.sqrt(x * x + y * y);

/** Frame-rate independent approach: `rate` is how many e-foldings happen per second. */
export const damp = (from: number, to: number, rate: number, dt: number): number =>
  lerp(to, from, Math.exp(-rate * dt));

/** Shortest signed distance from a to b on a circle of the given length. */
export function wrapDelta(a: number, b: number, length: number): number {
  const d = (((b - a) % length) + length) % length;
  return d > length / 2 ? d - length : d;
}

/** Small, fast, seedable generator (mulberry32). Same seed, same forest. */
export function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const lattice = (x: number, y: number): number => {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** Value noise in 0..1. */
export function noise2(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  return lerp(
    lerp(lattice(ix, iy), lattice(ix + 1, iy), ux),
    lerp(lattice(ix, iy + 1), lattice(ix + 1, iy + 1), ux),
    uy,
  );
}

export function fbm2(x: number, y: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise2(x, y);
    norm += amp;
    amp *= 0.5;
    x = x * 2.03 + 17.1;
    y = y * 2.03 + 9.7;
  }
  return sum / norm;
}
