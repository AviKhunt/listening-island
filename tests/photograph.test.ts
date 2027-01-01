import { describe, expect, test } from 'vitest';
import { cutOut } from '../src/play/photograph';

describe('what gets onto the picture', () => {
  test('all of it on a screen with an ordinary shape', () => {
    expect(cutOut({ width: 1200, height: 900 }, 600)).toEqual({ x: 0, y: 0, width: 1200, height: 900 });
  });

  test('on a wide screen the part with the turtle in it, wherever it is', () => {
    const size = { width: 2000, height: 1000 };
    expect(cutOut(size, 1000)).toEqual({ x: 250, y: 0, width: 1500, height: 1000 });
    expect(cutOut(size, 1700), 'not over the edge').toEqual({ x: 500, y: 0, width: 1500, height: 1000 });
    expect(cutOut(size, -400)).toEqual({ x: 0, y: 0, width: 1500, height: 1000 });
  });

  test('on a very tall phone less of the sky and the grass, so that it fits where people share it', () => {
    const { x, y, width, height } = cutOut({ width: 1000, height: 2400 }, 500);
    expect([x, width]).toEqual([0, 1000]);
    expect(height).toBe(1600);
    expect(y).toBeGreaterThan(200);
    expect(y + height).toBeLessThan(2400);
  });

  test('but never any of what somebody drew up there', () => {
    expect(cutOut({ width: 1000, height: 2400 }, 500, true)).toEqual({ x: 0, y: 0, width: 1000, height: 1600 });
  });
});
