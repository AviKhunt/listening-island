import { describe, expect, test } from 'vitest';
import { Runway } from '../src/voice/runway';

const PACE = 0.84;
const PIECE = 0.08;

/** Makes a sentence piece by piece at a given speed. Reports how long nobody hears anything, and how long the listener is left in silence afterwards. */
function listenTo(seconds: number, speed: number, runway = new Runway()): { readonly wait: number; readonly silence: number } {
  runway.begin();
  let [clock, held, cursor, silence] = [0, 0, 0, 0];
  let wait: number | null = null;
  for (let made = PIECE; made <= seconds + PIECE / 2; made += PIECE) {
    clock += PIECE / speed;
    runway.arrived(PIECE, clock);
    held += PIECE / PACE;
    if (wait === null && !runway.lasts(seconds, PACE, held)) continue;
    if (wait === null) [wait, cursor] = [clock, clock];
    silence += Math.max(0, clock - cursor);
    cursor = Math.max(cursor, clock) + held;
    held = 0;
  }
  return { wait: wait ?? clock, silence };
}

describe('waiting just long enough before speaking', () => {
  test('a quick computer hardly waits at all', () => {
    const { silence, wait } = listenTo(3, 3);
    expect(silence).toBe(0);
    expect(wait).toBeLessThan(0.3);
  });

  test.each([0.8, 0.6, 0.4, 0.2])('one that makes %f seconds of speech in a second waits once, then speaks without a gap', (speed) => {
    const { silence, wait } = listenTo(3, speed);
    expect(silence).toBe(0);
    expect(wait).toBeGreaterThan(0.5);
    expect(wait, 'no longer than it takes to make all of it').toBeLessThanOrEqual(3 / speed + 1e-6);
  });

  test('is not caught out by a sentence that turns out longer than expected', () => {
    const runway = new Runway();
    [0.1, 0.2, 0.3].forEach((at) => runway.arrived(1, at));
    expect(runway.lasts(1, PACE, 0.1)).toBe(false);
    expect(runway.lasts(1, PACE, 1)).toBe(true);
  });

  test('notices within a few pieces when the computer becomes busy', () => {
    const runway = new Runway();
    const ahead = 1;
    for (let n = 1; n <= 20; n++) runway.arrived(PIECE, n * 0.02);
    expect(runway.lasts(4, PACE, ahead)).toBe(true);
    for (let n = 1; n <= 3; n++) runway.arrived(PIECE, 0.4 + n * 0.3);
    expect(runway.lasts(4, PACE, ahead)).toBe(false);
  });

  test('remembers from one sentence to the next how slow the computer is', () => {
    const runway = new Runway();
    listenTo(3, 0.4, runway);
    runway.begin();
    runway.arrived(PIECE, 100);
    expect(runway.lasts(3, PACE, 1)).toBe(false);
  });

  test('sound that arrives all at once does not make a slow computer look quick', () => {
    const runway = new Runway();
    listenTo(3, 0.4, runway);
    runway.begin();
    runway.arrived(4, 100);
    runway.begin();
    runway.arrived(PIECE, 101);
    expect(runway.lasts(3, PACE, 1)).toBe(false);
  });

  test('sound that arrives all at once, like humming, does not count as slow', () => {
    const runway = new Runway();
    runway.arrived(4, 0.02);
    expect(runway.lasts(4, PACE, 0.7)).toBe(true);
  });
});
