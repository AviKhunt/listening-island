import { describe, expect, test } from 'vitest';
import { bellyAt, LIMB_ROOT, LIMBS, PROFILE, SHOULDER } from '../src/creature/anatomy';
import { TAU } from '../src/shared/math';
import { radiusAt } from '../src/world/shell';

/** Points round the edge of whatever grows out of the shell, where it begins. */
const round = (edge: (cos: number, sin: number) => readonly [number, number, number]) =>
  Array.from({ length: 24 }, (_, i) => edge(Math.cos((i / 24) * TAU), Math.sin((i / 24) * TAU)));

const isInside = ([x, y, z]: readonly [number, number, number]): boolean => radiusAt(x, z) < 0.96 && y > bellyAt(radiusAt(x, z));

describe('the body under the island', () => {
  test('the belly is deepest in the middle and follows the profile up to the rim', () => {
    expect(bellyAt(0)).toBeCloseTo(-13.4);
    expect(bellyAt(0.68)).toBeCloseTo(-10.2);
    PROFILE.slice(7).forEach(([radius, height]) => expect(bellyAt(radius)).toBeCloseTo(height));
  });

  test('the neck begins inside the shell', () => {
    const { x, y, z, girth } = SHOULDER;
    round((cos, sin) => [x + sin * girth, y + cos * girth, z]).forEach((point) => expect(isInside(point), String(point)).toBe(true));
  });

  test.each(LIMBS)('the $name at $at begins inside the shell', ({ at: [x, y, z], chord }) => {
    round((cos, sin) => [x, y + sin * LIMB_ROOT.thick, z + cos * chord * LIMB_ROOT.width]).forEach((point) => expect(isInside(point), String(point)).toBe(true));
  });
});
