import { Vector3 } from 'three';
import { describe, expect, test } from 'vitest';
import { seeded } from '../src/shared/math';
import { meadowAt, POND, pondRadiusAt, radiusAt } from '../src/world/shell';
import { layStones, stoneShape } from '../src/world/stones';

describe('stones', () => {
  test('are rounded by weather: no face stands out from its neighbours', () => {
    const shape = stoneShape(1, 1);
    const [position, normal, index] = [shape.getAttribute('position'), shape.getAttribute('normal'), shape.getIndex()];
    if (!index) throw new Error('Neighbouring faces do not share their corners.');
    const corner = (i: number): Vector3 => new Vector3().fromBufferAttribute(position, i);
    let sharpest = 1;
    for (let i = 0; i < index.count; i += 3) {
      const [a, b, c] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
      const face = corner(b).sub(corner(a)).cross(corner(c).sub(corner(a))).normalize();
      for (const v of [a, b, c]) sharpest = Math.min(sharpest, face.dot(new Vector3().fromBufferAttribute(normal, v)));
    }
    expect(sharpest).toBeGreaterThan(Math.cos(Math.PI / 5));
  });

  test('come in different shapes, all about the same size', () => {
    const reach = [1, 2, 3].map((seed) => {
      const shape = stoneShape(seed, 1);
      shape.computeBoundingSphere();
      return shape.boundingSphere?.radius ?? 0;
    });
    expect(new Set(reach.map((r) => r.toFixed(4))).size).toBe(3);
    reach.forEach((r) => expect(r).toBeGreaterThan(0.6));
    reach.forEach((r) => expect(r).toBeLessThan(1.3));
  });

  test('ring the pond and dot the meadow, but keep out of the first view of Mossback', () => {
    const stones = layStones(seeded(505));
    const byWater = stones.filter((s) => pondRadiusAt(s.x, s.z) < 1.4);
    const inMeadow = stones.filter((s) => !byWater.includes(s));
    expect(byWater.length).toBeGreaterThan(20);
    expect(inMeadow.length).toBeGreaterThan(20);
    for (const { x, z } of inMeadow) {
      expect(radiusAt(x, z)).toBeLessThanOrEqual(0.93);
      expect(meadowAt(x, z)).toBeGreaterThanOrEqual(0.5);
      expect(Math.abs(x) < 6 && z < -15).toBe(false);
    }
    expect(stones.every((s) => Math.hypot(s.x - POND.x, s.z - POND.z) > 2)).toBe(true);
  });
});
