import { describe, expect, test, vi } from 'vitest';
import { once } from '../src/shared/once';

describe('doing something once', () => {
  test('gives everybody the same thing, even those who ask while it is being made', async () => {
    const make = vi.fn(async () => ({}));
    const get = once(make);
    const [a, b] = await Promise.all([get(), get()]);
    expect(b).toBe(a);
    expect(await get()).toBe(a);
    expect(make).toHaveBeenCalledTimes(1);
  });

  test('tries again after a failure', async () => {
    const make = vi.fn(async () => 'a song').mockRejectedValueOnce(new Error('hoarse'));
    const get = once(make);
    await expect(get()).rejects.toThrow('hoarse');
    expect(await get()).toBe('a song');
  });
});
