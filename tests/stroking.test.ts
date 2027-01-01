import { describe, expect, test, vi } from 'vitest';
import { Stroking } from '../src/play/stroking';

const FRAME = 1 / 60;
function setting() {
  const enjoyed = vi.fn();
  const stroking = new Stroking(enjoyed);
  const wait = (seconds: number): void => { for (let t = 0; t < seconds; t += FRAME) stroking.update(FRAME); };
  /** A hand that goes this far in every second, as a share of the height of the screen. */
  const stroke = (seconds: number, speed = 1): void => {
    for (let t = 0; t < seconds; t += FRAME) {
      stroking.feel(speed * FRAME);
      stroking.update(FRAME);
    }
  };
  return { stroking, enjoyed, wait, stroke };
}

describe('stroking the turtle', () => {
  test('a second and a half of it closes its eyes, and they open again when the hand has gone', () => {
    const { stroking, stroke, wait } = setting();
    stroke(1.5);
    expect(stroking.bliss).toBeGreaterThan(0.6);
    stroke(3);
    expect(stroking.bliss).toBeGreaterThan(0.9);
    wait(4);
    expect(stroking.bliss).toBeLessThan(0.05);
  });

  test('a pointer that only passes by does not count', () => {
    const { stroking, enjoyed, stroke, wait } = setting();
    stroke(0.25, 1.4);
    wait(0.5);
    expect(stroking.bliss).toBeLessThan(0.15);
    wait(5);
    expect(enjoyed).not.toHaveBeenCalled();
  });

  test('a hand that lies still is no stroking', () => {
    const { stroking, stroke } = setting();
    stroke(5, 0);
    expect(stroking.bliss).toBe(0);
  });

  test('it says so once the hand has gone, and not after every stroke', () => {
    const { enjoyed, stroke, wait } = setting();
    stroke(3);
    expect(enjoyed, 'not while it is enjoying it').not.toHaveBeenCalled();
    wait(4);
    expect(enjoyed).toHaveBeenCalledOnce();
    stroke(3);
    wait(4);
    expect(enjoyed, 'that was only a moment ago').toHaveBeenCalledOnce();
    wait(40);
    stroke(3);
    wait(4);
    expect(enjoyed).toHaveBeenCalledTimes(2);
  });

  test('whoever asks with words instead of a hand gets the same, without another remark', () => {
    const { stroking, enjoyed, wait } = setting();
    stroking.imagine();
    wait(2);
    expect(stroking.bliss).toBeGreaterThan(0.9);
    wait(8);
    expect(stroking.bliss).toBeLessThan(0.05);
    expect(enjoyed).not.toHaveBeenCalled();
  });
});
