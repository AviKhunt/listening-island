import { describe, expect, test } from 'vitest';
import { layoutStars, scatterInk } from '../src/world/starwriting';

const WIDTH = 60;
const HEIGHT = 20;
/** A solid bar of ink across the middle. */
const bar = { width: WIDTH, height: HEIGHT, inked: (x: number, y: number) => x >= 10 && x < 50 && y >= 8 && y < 12 };

describe('writing with stars', () => {
  test('points land only where there is ink', () => {
    const points = scatterInk(bar, 120, 3);
    expect(points.length).toBeGreaterThan(40);
    points.forEach(([x, y]) => expect(bar.inked(Math.floor(x), Math.floor(y))).toBe(true));
  });

  test('points keep their distance, so strokes read as lines and not as clumps', () => {
    const points = scatterInk(bar, 60, 3);
    let nearest = Infinity;
    points.forEach((a, i) => points.slice(i + 1).forEach((b) => (nearest = Math.min(nearest, Math.hypot(a[0] - b[0], a[1] - b[1])))));
    expect(nearest).toBeGreaterThan(0.6);
  });

  test('empty ink gives no points rather than looping for ever', () => {
    expect(scatterInk({ width: 10, height: 10, inked: () => false }, 50, 1)).toEqual([]);
  });

  test('the words sit in front of the visitor, above the head, whatever their length', () => {
    const short = layoutStars([[0, 0], [WIDTH, HEIGHT]], WIDTH, HEIGHT);
    const wide = layoutStars([[0, 0], [1000, HEIGHT]], 1000, HEIGHT);
    [...short, ...wide].forEach(([x, y, z]) => {
      expect(Math.hypot(x, y, z)).toBeCloseTo(1, 5);
      expect(z).toBeLessThan(0);
      expect(y).toBeGreaterThan(0.2);
    });
    const spread = (d: readonly (readonly number[])[]) => Math.abs(Math.atan2(d[1][0], -d[1][2]) - Math.atan2(d[0][0], -d[0][2]));
    expect(spread(wide)).toBeLessThan(1.6);
  });
});
