import { describe, expect, test } from 'vitest';
import { capsule, ellipsoid, smax, smin } from '../src/sculpt/sdf';
import { sculpt } from '../src/sculpt/mesher';

const RADIUS = 2;
const ball = (x: number, y: number, z: number) => Math.sqrt(x * x + y * y + z * z) - RADIUS;
const box = { min: [-3, -3, -3], max: [3, 3, 3] } as const;

describe('signed distance shapes', () => {
  test('an ellipsoid is zero on its surface, negative inside, positive outside', () => {
    expect(ellipsoid(3, 0, 0, 3, 2, 1)).toBeCloseTo(0, 6);
    expect(ellipsoid(0, 0, 0, 3, 2, 1)).toBeLessThan(0);
    expect(ellipsoid(0, 4, 0, 3, 2, 1)).toBeGreaterThan(0);
  });

  test('a capsule measures distance to its spine with a radius that tapers', () => {
    expect(capsule(0, 3, 0, 0, 0, 0, 10, 0, 0, 1, 1)).toBeCloseTo(2, 6);
    expect(capsule(10, 3, 0, 0, 0, 0, 10, 0, 0, 1, 2)).toBeCloseTo(1, 6);
  });

  test('smooth union never sits above either shape and matches them far apart', () => {
    expect(smin(1, 1.1, 0.5)).toBeLessThan(1);
    expect(smin(1, 9, 0.5)).toBe(1);
    expect(smax(1, 9, 0.5)).toBe(9);
  });
});

describe('sculpting a solid into a mesh', () => {
  const mesh = sculpt(ball, box, 0.25);

  test('puts every point on the surface', () => {
    for (let i = 0; i < mesh.position.length; i += 3) {
      const r = Math.hypot(mesh.position[i], mesh.position[i + 1], mesh.position[i + 2]);
      expect(Math.abs(r - RADIUS)).toBeLessThan(0.02);
    }
  });

  test('points normals outwards', () => {
    for (let i = 0; i < mesh.position.length; i += 3) {
      const dot = mesh.position[i] * mesh.normal[i] + mesh.position[i + 1] * mesh.normal[i + 1] + mesh.position[i + 2] * mesh.normal[i + 2];
      expect(dot / RADIUS).toBeGreaterThan(0.99);
    }
  });

  test('is watertight: every edge is shared by exactly two triangles, wound outwards', () => {
    const edges = new Map<string, number>();
    let volume = 0;
    const p = (i: number) => [mesh.position[i * 3], mesh.position[i * 3 + 1], mesh.position[i * 3 + 2]];
    for (let i = 0; i < mesh.index.length; i += 3) {
      const [a, b, c] = [mesh.index[i], mesh.index[i + 1], mesh.index[i + 2]];
      [[a, b], [b, c], [c, a]].forEach(([u, v]) => {
        const key = u < v ? `${u},${v}` : `${v},${u}`;
        edges.set(key, (edges.get(key) ?? 0) + 1);
      });
      const [A, B, C] = [p(a), p(b), p(c)];
      volume += (A[0] * (B[1] * C[2] - B[2] * C[1]) - A[1] * (B[0] * C[2] - B[2] * C[0]) + A[2] * (B[0] * C[1] - B[1] * C[0])) / 6;
    }
    expect([...edges.values()].every((n) => n === 2)).toBe(true);
    expect(volume).toBeCloseTo((4 / 3) * Math.PI * RADIUS ** 3, 0);
  });

  test('leaves open surfaces bright and darkens crevices', () => {
    expect(Math.min(...mesh.ao)).toBeGreaterThan(0.9);
    const pair = (x: number, y: number, z: number) => Math.min(ball(x - 2.02, y, z), ball(x + 2.02, y, z));
    const touching = sculpt(pair, { min: [-5, -3, -3], max: [5, 3, 3] }, 0.25);
    expect(Math.min(...touching.ao)).toBeLessThan(0.6);
  });
});
