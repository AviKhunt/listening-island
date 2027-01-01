import { describe, expect, test } from 'vitest';
import { Env } from '../src/render/env';
import { Stars } from '../src/world/stars';

describe('the stars', () => {
  test('say when they begin to gather, and not when there is nothing to gather for', () => {
    const stars = new Stars(new Env());
    expect(stars.write([]), 'somebody is only about to draw, and should go on looking up').toBe(false);
    expect(stars.write([[[0, 0.6, -0.8], [0.1, 0.6, -0.79]]])).toBe(true);
    expect(stars.write(null)).toBe(false);
  });
});
