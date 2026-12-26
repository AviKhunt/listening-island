import { describe, expect, test } from 'vitest';
import { Spring } from '../src/creature/motion';
import { FEELINGS, mixFeelings } from '../src/creature/feelings';

describe('springs that carry the weight of the head', () => {
  test('settle on their target', () => {
    const s = new Spring(0);
    for (let i = 0; i < 600; i++) s.step(5, 0.8, 1, 1 / 60);
    expect(s.value).toBeCloseTo(5, 2);
    expect(s.velocity).toBeCloseTo(0, 2);
  });

  test('stay calm after a long pause between frames', () => {
    const s = new Spring(0);
    for (let i = 0; i < 40; i++) s.step(1, 2, 0.7, 0.9);
    expect(Number.isFinite(s.value)).toBe(true);
    expect(Math.abs(s.value)).toBeLessThan(3);
  });

  test('underdamped springs overshoot, critically damped ones do not', () => {
    const peak = (damping: number) => {
      const s = new Spring(0);
      let top = 0;
      for (let i = 0; i < 400; i++) top = Math.max(top, s.step(1, 1, damping, 1 / 60));
      return top;
    };
    expect(peak(0.4)).toBeGreaterThan(1.1);
    expect(peak(1)).toBeLessThan(1.02);
  });
});

describe('feelings', () => {
  test('every feeling keeps the lids and pupils in range', () => {
    Object.values(FEELINGS).forEach((f) => {
      expect(f.upper).toBeGreaterThanOrEqual(-0.5);
      expect(f.upper).toBeLessThanOrEqual(1);
      expect(f.pupil).toBeGreaterThanOrEqual(0);
      expect(f.pupil).toBeLessThanOrEqual(1);
    });
  });

  test('blending halfway lands between the two', () => {
    const half = mixFeelings(FEELINGS.calm, FEELINGS.surprised, 0.5);
    expect(half.upper).toBeCloseTo((FEELINGS.calm.upper + FEELINGS.surprised.upper) / 2, 6);
  });
});
