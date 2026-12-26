import { Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { describe, expect, test } from 'vitest';
import { girthAt } from '../src/creature/anatomy';
import { aim, neckPath, type Posture } from '../src/creature/posture';
import { traceSpine } from '../src/creature/spine';
import { TAU } from '../src/shared/math';
import { heightAt, radiusAt } from '../src/world/shell';

const RINGS = 120;
const EYES = 1.7;
/** Skin has thickness and wrinkles, so it folds a little before the numbers say it must. */
const TIGHTEST = 0.85;
const UP = new Vector3(0, 1, 0);

const standingAt = (x: number, z: number): Vector3 => new Vector3(x, heightAt(x, z) + EYES, z);
const everywhereOnTheIsland = [-30, -20, -10, 0, 10, 20, 30]
  .flatMap((x) => [-40, -30, -20, -10, 0, 10, 20, 30, 40].map((z) => [x, z] as const))
  .filter(([x, z]) => radiusAt(x, z) < 0.95)
  .map(([x, z]) => standingAt(x, z));
const allRound = Array.from({ length: 16 }, (_, i) => (i / 16) * TAU)
  .flatMap((yaw) => [-0.2, 0.15, 0.6].map((pitch) => new Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(116)));

const headFor = (visitor: Vector3, posture: Posture): Matrix4 => {
  const { at, yaw, pitch } = aim(visitor, visitor, posture);
  return new Matrix4().compose(at, new Quaternion().setFromEuler(new Euler(-pitch, yaw, 0, 'YXZ')), new Vector3(1, 1, 1));
};

/** 1 where the inside of the bend would start to fold into itself. */
const tightest = (visitor: Vector3, posture: Posture): number => {
  const head = headFor(visitor, posture);
  const rings = traceSpine(neckPath(head, posture.turned), UP, new Vector3(0, 1, 0).transformDirection(head), RINGS);
  return Math.max(...rings.map((ring, i) => ring.bend.length() * girthAt(i / (RINGS - 1))));
};
const worst = (visitors: readonly Vector3[], postures: readonly Posture[]): number =>
  Math.max(...visitors.flatMap((visitor) => postures.map((posture) => tightest(visitor, posture))));

const LISTENING: Posture = { turned: 1, rise: 1, clock: 5 };
const SWIMMING: Posture = { turned: 0, rise: 1, clock: 5 };

describe('the neck never folds into itself', () => {
  test('wherever the visitor stands', () => {
    expect(worst(everywhereOnTheIsland, [LISTENING])).toBeLessThan(TIGHTEST);
  });

  test('from whichever side the visitor watches it swim', () => {
    expect(worst(allRound, [SWIMMING, { ...SWIMMING, clock: 17 }])).toBeLessThan(TIGHTEST);
  });

  test('while it turns round', () => {
    const turning = [1, 2, 3, 4, 5, 6, 7].map((step) => ({ ...LISTENING, turned: step / 8 }));
    expect(worst(everywhereOnTheIsland, turning)).toBeLessThan(TIGHTEST);
  });

  test('from the moment it comes out of the clouds', () => {
    const rising = [0.75, 0.8, 0.85, 0.9, 0.95].map((rise) => ({ ...LISTENING, rise }));
    expect(worst([standingAt(0, 14), standingAt(6, -10)], rising)).toBeLessThan(TIGHTEST);
  });
});

describe('the head', () => {
  test('is hidden far below until it rises', () => {
    expect(aim(standingAt(0, 14), standingAt(0, 14), { ...LISTENING, rise: 0 }).at.y).toBeLessThan(-50);
    expect(aim(standingAt(0, 14), standingAt(0, 14), LISTENING).at.y).toBeGreaterThan(8);
  });

  test('turns back to face someone on the shell', () => {
    const visitor = standingAt(20, 0);
    const { at, yaw } = aim(visitor, visitor, LISTENING);
    expect(at.z).toBeLessThan(-40);
    expect(Math.sin(yaw)).toBeGreaterThan(0);
    expect(Math.cos(yaw)).toBeGreaterThan(0.5);
  });

  test('stretches ahead to swim and glances at whoever watches', () => {
    const [left, right] = [new Vector3(-80, 10, -90), new Vector3(80, 10, -90)].map((visitor) => aim(visitor, visitor, SWIMMING));
    expect(left.at.z).toBeLessThan(-65);
    expect(Math.cos(left.yaw)).toBeLessThan(0);
    expect(Math.sin(left.yaw)).toBeLessThan(-0.3);
    expect(Math.sin(right.yaw)).toBeGreaterThan(0.3);
  });

  test('swings round beside the shell, not through it', () => {
    const visitor = standingAt(0, 10);
    [0.25, 0.5, 0.75].forEach((turned) => {
      const { at } = aim(visitor, visitor, { ...LISTENING, turned });
      expect(radiusAt(at.x, at.z)).toBeGreaterThan(1.1);
    });
  });
});
