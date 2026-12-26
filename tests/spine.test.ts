import { describe, expect, test } from 'vitest';
import { Vector3 } from 'three';
import { traceSpine } from '../src/creature/spine';

const RINGS = 80;
const lookingBack = () => traceSpine(
  [new Vector3(0, -6, -38), new Vector3(0, -9, -62), new Vector3(0, 6, -72), new Vector3(0, 9, -54)],
  new Vector3(0, 1, 0), new Vector3(0, 1, 0), RINGS,
);

describe('the neck', () => {
  test('starts at the shell and ends at the skull', () => {
    const rings = lookingBack();
    expect(rings).toHaveLength(RINGS);
    expect(rings[0].centre.distanceTo(new Vector3(0, -6, -38))).toBeLessThan(1e-6);
    expect(rings[RINGS - 1].centre.distanceTo(new Vector3(0, 9, -54))).toBeLessThan(1e-6);
  });

  test('arrives the right way up even after curling back over itself', () => {
    const rings = lookingBack();
    expect(rings[0].up.y).toBeGreaterThan(0.95);
    expect(rings[RINGS - 1].up.y).toBeGreaterThan(0.95);
  });

  test('never flips or shears between one ring and the next', () => {
    const rings = lookingBack();
    rings.forEach((r) => {
      expect(r.up.length()).toBeCloseTo(1, 5);
      expect(r.side.length()).toBeCloseTo(1, 5);
      expect(Math.abs(r.up.dot(r.side))).toBeLessThan(1e-4);
    });
    for (let i = 1; i < RINGS; i++) expect(rings[i].up.dot(rings[i - 1].up)).toBeGreaterThan(0.95);
  });

  test('copes with a head turned square to the side', () => {
    const rings = traceSpine(
      [new Vector3(0, -6, -38), new Vector3(0, -7, -56), new Vector3(-14, 0, -70), new Vector3(0, 0, -70)],
      new Vector3(0, 1, 0), new Vector3(0, 1, 0), RINGS,
    );
    expect(rings[RINGS - 1].up.y).toBeGreaterThan(0.95);
    expect(rings.every((r) => Number.isFinite(r.up.x + r.side.x + r.bend.x))).toBe(true);
  });
});
