import { describe, expect, test } from 'vitest';
import { seeded, TAU } from '../src/shared/math';
import { heightAt, isStandable, normalAt, POND, radiusAt, RIM, scuteAt, SPAWN, waterDepthAt } from '../src/world/shell';

describe('the island is a turtle shell', () => {
  test('is highest near the old tree and falls away to the rim', () => {
    expect(heightAt(0, 14)).toBeGreaterThan(11);
    expect(heightAt(0, 14)).toBeGreaterThan(heightAt(0, -20));
    expect(Math.abs(heightAt(0, -RIM.z))).toBeLessThan(1.2);
  });

  test('has the five spine plates real turtles have, in order from head to tail', () => {
    const spine = [-33, -18, 0, 16, 32].map((z) => scuteAt(0, z).id);
    expect(new Set(spine).size).toBe(5);
  });

  test('paths follow the seams between plates', () => {
    const middleOfPlate = scuteAt(0, 0);
    expect(middleOfPlate.edge).toBeGreaterThan(4);
    let narrowest = Infinity;
    for (let z = 0; z < 16; z += 0.25) narrowest = Math.min(narrowest, scuteAt(0, z).edge);
    expect(narrowest).toBeLessThan(0.3);
  });

  test('mirrors left and right like a living thing, apart from the pond', () => {
    expect(scuteAt(-20, 9).edge).toBeCloseTo(scuteAt(20, 9).edge, 5);
  });

  test('the nearest seam is as far away as it says', () => {
    const rand = seeded(5);
    const around = (x: number, z: number, r: number): number[] => Array.from({ length: 90 }, (_, k) => scuteAt(x + Math.cos((k / 90) * TAU) * r, z + Math.sin((k / 90) * TAU) * r).id);
    for (let i = 0; i < 200; i++) {
      const [x, z] = [(rand() - 0.5) * 2 * RIM.x, (rand() - 0.5) * 2 * RIM.z];
      const { id, edge } = scuteAt(x, z);
      expect(around(x, z, edge * 0.99).every((there) => there === id)).toBe(true);
      expect(around(x, z, edge * 1.02 + 0.01).some((there) => there !== id)).toBe(true);
    }
  });

  test('has no cliffs a visitor could trip over', () => {
    for (let z = -36; z < 36; z += 1.5) {
      for (let x = -24; x < 24; x += 1.5) {
        if (radiusAt(x, z) > 0.85) continue;
        expect(Math.abs(heightAt(x + 0.25, z) - heightAt(x, z))).toBeLessThan(0.55);
      }
    }
  });

  test('normals point up and have unit length', () => {
    const [x, y, z] = normalAt(6, -8);
    expect(Math.hypot(x, y, z)).toBeCloseTo(1, 6);
    expect(y).toBeGreaterThan(0.6);
  });
});

describe('where a visitor can be', () => {
  test('arrives on dry, open ground facing the head', () => {
    expect(isStandable(SPAWN.x, SPAWN.z)).toBe(true);
    expect(waterDepthAt(SPAWN.x, SPAWN.z)).toBe(0);
    expect(SPAWN.z).toBeLessThan(0);
  });

  test('cannot walk off the edge or into deep water', () => {
    expect(isStandable(0, -RIM.z - 1)).toBe(false);
    expect(isStandable(RIM.x + 2, 0)).toBe(false);
    expect(waterDepthAt(POND.x, POND.z)).toBeGreaterThan(0.8);
    expect(isStandable(POND.x, POND.z)).toBe(false);
  });
});
