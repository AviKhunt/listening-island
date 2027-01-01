import { describe, expect, test, vi } from 'vitest';
import { noticeMore } from '../src/site/arrivals';

describe('hearing about what has been downloaded', () => {
  test('only when there is more than before', () => {
    const arrived = vi.fn();
    const look = noticeMore(arrived);
    look(2);
    expect(arrived, 'it was there already').not.toHaveBeenCalled();
    [2, 3, 3, 1].forEach(look);
    expect(arrived).toHaveBeenCalledOnce();
    look(2);
    expect(arrived, 'deleted, and fetched again').toHaveBeenCalledTimes(2);
  });

  test('once, even if whoever hears about it looks again at once', () => {
    let looks = 0;
    const look: (count: number) => void = noticeMore(() => {
      if (++looks < 100) look(1);
    });
    look(0);
    look(1);
    expect(looks).toBe(1);
  });
});
