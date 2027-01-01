import { describe, expect, test } from 'vitest';
import { pitchFor, starsAlong, type Direction, type Drawing } from '../src/world/drawing';
import { apply, describeWorld, initialWorld, isNight } from '../src/world/state';

/** A place in the sky, by how far to the right and how far up somebody looks. */
const at = (right: number, up: number): Direction => [Math.sin(right) * Math.cos(up), Math.sin(up), -Math.cos(right) * Math.cos(up)];
const angle = (a: Direction, b: Direction): number => Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]));
const LINE: Drawing = [[at(-0.3, 0.7), at(0, 0.7), at(0.3, 0.7)]];

describe('what becomes of a drawing', () => {
  test('stars gather where the line was drawn, along all of it', () => {
    const stars = starsAlong(LINE);
    stars.forEach((star) => {
      expect(Math.hypot(...star)).toBeCloseTo(1, 5);
      expect(Math.abs(Math.asin(star[1]) - 0.7), 'beside the line').toBeLessThan(0.03);
    });
    const rights = stars.map(([x, , z]) => Math.atan2(x, -z)).sort((a, b) => a - b);
    expect(rights[0]).toBeLessThan(-0.27);
    expect(rights.at(-1)).toBeGreaterThan(0.27);
    expect(Math.max(...rights.slice(1).map((right, i) => right - rights[i]!)), 'no gap that anybody would see').toBeLessThan(0.03);
  });

  test('the sky between two lines stays empty', () => {
    const stars = starsAlong([[at(-0.5, 0.6), at(-0.4, 0.9)], [at(0.4, 0.6), at(0.5, 0.9)]]);
    expect(stars.some(([x]) => x < -0.2)).toBe(true);
    expect(stars.some(([x]) => x > 0.2)).toBe(true);
    expect(stars.filter((star) => angle(star, at(0, 0.75)) < 0.2)).toEqual([]);
  });

  test('a dot is a small cluster, and a scribble never takes more stars than there are', () => {
    const dot = starsAlong([[at(0, 0.7)]]);
    expect(dot.length).toBeGreaterThan(8);
    dot.forEach((star) => expect(angle(star, at(0, 0.7))).toBeLessThan(0.04));
    const scribble = Array.from({ length: 400 }, (_, i) => at(i % 2 ? 0.5 : -0.5, 0.5 + i / 1000));
    expect(starsAlong([scribble]).length).toBeLessThanOrEqual(1500);
  });

  test('nothing drawn is nothing in the sky', () => {
    expect(starsAlong([])).toEqual([]);
    expect(starsAlong([[]])).toEqual([]);
  });
});

describe('a drawing in the world', () => {
  const drawn = apply({ ...initialWorld, hour: 12, weather: 'rain' }, { kind: 'draw', drawing: LINE });

  test('needs a dark and open sky, like writing does', () => {
    expect(isNight(drawn.hour)).toBe(true);
    expect(drawn.weather).toBe('clear');
    expect(drawn.starDrawing).toBe(LINE);
    expect(describeWorld(drawn)).toContain('a drawing made of stars');
  });

  test('takes the place of what was written, and the other way round', () => {
    const written = apply(drawn, { kind: 'write', text: 'hello' });
    expect([written.starText, written.starDrawing]).toEqual(['hello', null]);
    const again = apply(written, { kind: 'draw', drawing: LINE });
    expect([again.starText, again.starDrawing]).toEqual([null, LINE]);
  });

  test.each([[{ kind: 'write', text: '' }], [{ kind: 'calm' }], [{ kind: 'travel', realm: 'sea' }]] as const)('goes when the stars are sent home: %o', (wish) => {
    expect(apply(drawn, wish).starDrawing).toBeNull();
  });

  test('comes along into space', () => expect(apply(drawn, { kind: 'travel', realm: 'space' }).starDrawing).toBe(LINE));
});

describe('a picture with the drawing on it', () => {
  const HALF = Math.PI / 6;
  const at = (elevation: number): Direction => [0, Math.sin(elevation), -Math.cos(elevation)];

  test('is taken looking just high enough, so that whoever it was drawn for is on it too', () => {
    const top = 0.9;
    const pitch = pitchFor([[at(0.5), at(top)]], HALF);
    expect(pitch + HALF, 'nothing is cut off').toBeGreaterThan(top);
    expect(pitch + HALF, 'and no room is wasted').toBeLessThan(top + 0.15);
  });

  test('never looks at the ground, nor straight up', () => {
    expect(pitchFor([[at(0.05)]], HALF)).toBeGreaterThanOrEqual(0.15);
    expect(pitchFor([[at(1.5)]], HALF)).toBeLessThanOrEqual(0.75);
  });
});
