import { describe, expect, test } from 'vitest';
import { Runway } from '../src/voice/runway';

const PACE = 0.84;

/** Makes a sentence piece by piece at a given speed, and reports how long the listener is left in silence halfway through. */
function silenceDuring(runway: Runway, seconds: number, speed: number): { silence: number; wait: number } {
  const piece = 0.08;
  runway.begin();
  let clock = 0.05;
  let cursor = 0;
  let silence = 0;
  let wait = 0;
  for (let made = piece, n = 1; made <= seconds; made += piece, n++) {
    runway.arrived(piece, clock);
    if (n === 3) {
      wait = runway.hold(seconds, PACE);
      cursor = clock + wait + (3 * piece) / PACE;
    } else if (n > 3) {
      silence += Math.max(0, clock - cursor);
      cursor = Math.max(cursor, clock) + piece / PACE;
    }
    clock += piece / speed;
  }
  return { silence, wait };
}

describe('waiting just long enough before speaking', () => {
  test('a quick computer hardly waits at all', () => {
    const { silence, wait } = silenceDuring(new Runway(), 3, 3);
    expect(silence).toBe(0);
    expect(wait).toBeLessThan(0.25);
  });

  test('a slow one waits once, then speaks without a gap', () => {
    const { silence, wait } = silenceDuring(new Runway(), 3, 0.6);
    expect(silence).toBeLessThan(0.05);
    expect(wait).toBeGreaterThan(0.8);
  });

  test('never keeps anyone waiting for ever', () => {
    const { wait } = silenceDuring(new Runway(), 12, 0.1);
    expect(wait).toBeLessThanOrEqual(6);
  });

  test('sound that arrives all at once, like humming, does not count as slow', () => {
    const runway = new Runway();
    runway.begin();
    runway.arrived(4, 0.02);
    expect(runway.hold(4, PACE)).toBeLessThan(0.25);
  });
});
