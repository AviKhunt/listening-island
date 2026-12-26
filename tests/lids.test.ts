import { describe, expect, test, vi } from 'vitest';
import { Timeline } from '../src/app/timeline';
import { Lids } from '../src/xr/lids';

const FRAME = 1 / 72;

/** Someone wearing a headset, and how dark it was before their eyes in every picture. */
function visitor() {
  const timeline = new Timeline();
  const lids = new Lids(timeline);
  const seen: number[] = [];
  /** Lets time pass picture by picture, leaving the program its turn in between. */
  const pass = async (seconds: number): Promise<void> => {
    for (let t = 0; t < seconds; t += FRAME) {
      timeline.update(FRAME);
      seen.push(lids.dark);
      await Promise.resolve();
      await Promise.resolve();
    }
  };
  return { lids, seen, pass };
}

const jumps = (seen: readonly number[]): number[] => seen.slice(1).map((v, i) => Math.abs(v - seen[i]));

describe('what is before the eyes in a headset', () => {
  test('stays dark until there is something to see, then clears', async () => {
    const { lids, seen, pass } = visitor();
    lids.close();
    await pass(1);
    expect(lids.shut).toBe(true);
    void lids.open();
    expect(lids.shut, 'in the very first picture').toBe(true);
    await pass(3);
    expect(lids.dark).toBe(0);
    expect(Math.max(...jumps(seen))).toBeLessThan(0.05);
  });

  test('a blink hides what happens during it', async () => {
    const { lids, seen, pass } = visitor();
    const move = vi.fn(() => expect(lids.shut).toBe(true));
    void lids.blink(move);
    expect(lids.blinking).toBe(true);
    await pass(1);
    expect(move).toHaveBeenCalledOnce();
    expect(Math.max(...seen)).toBe(1);
    expect(lids.dark).toBe(0);
    expect(lids.blinking).toBe(false);
  });

  test('blinks once at a time', async () => {
    const { lids, pass } = visitor();
    const [first, second] = [vi.fn(), vi.fn()];
    void lids.blink(first);
    void lids.blink(second);
    await pass(1);
    expect(first).toHaveBeenCalledOnce();
    expect(second).not.toHaveBeenCalled();
  });

  test('blinking on arrival never lets the light in early', async () => {
    const { lids, seen, pass } = visitor();
    lids.close();
    void lids.open();
    await pass(0.3);
    const before = lids.dark;
    void lids.blink(() => undefined);
    await pass(FRAME);
    expect(lids.dark).toBeGreaterThan(before - 0.05);
    await pass(3);
    expect(lids.dark).toBe(0);
    expect(Math.max(...seen)).toBe(1);
  });

  test('putting the headset on again starts in the dark, whatever was going on', async () => {
    const { lids, pass } = visitor();
    void lids.blink(() => undefined);
    await pass(0.05);
    lids.close();
    expect(lids.shut).toBe(true);
    expect(lids.blinking).toBe(false);
  });
});
