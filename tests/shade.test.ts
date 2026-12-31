import { describe, expect, test } from 'vitest';
import { Vector3 } from 'three';
import { LIMBS } from '../src/creature/anatomy';
import { aim } from '../src/creature/posture';
import { SHADOW_CENTRE, shadowReach } from '../src/app/shade';

const HEAD = 9;
const farthest = (points: readonly Vector3[]): number => Math.max(...points.map((point) => point.distanceTo(SHADOW_CENTRE)));

describe('how far shadows are drawn', () => {
  test('to the tip of the nose and of every flipper, for whoever sees all of the turtle', () => {
    const eye = new Vector3(80, 30, -85);
    const heads = Array.from({ length: 60 }, (_, clock) => aim(new Vector3(0, 9, 0), eye, { turned: 0, rise: 1, clock }).at);
    const tips = LIMBS.map(({ at: [x, y, z], side, length, sweep }) => new Vector3(x + side * length, y, z + sweep));
    expect(shadowReach(eye)).toBeGreaterThan(farthest(heads) + HEAD);
    expect(shadowReach(eye)).toBeGreaterThan(farthest(tips));
  });

  test('closer and sharper for whoever stands on the shell', () => {
    [new Vector3(0, 10, 0), new Vector3(20, 6, -30), new Vector3(-8, 6, 34)].forEach((eye) => expect(shadowReach(eye)).toBe(56));
  });

  test('without a jump in between', () => {
    const reaches = Array.from({ length: 100 }, (_, i) => shadowReach(new Vector3(0, 9, 30 + i)));
    reaches.slice(1).forEach((reach, i) => expect(Math.abs(reach - reaches[i]!)).toBeLessThan(8));
  });
});
