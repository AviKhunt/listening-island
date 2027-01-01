import { describe, expect, test } from 'vitest';
import { inTurn } from '../src/shared/turns';

/** Lets one after another have a lock, the way a browser does. */
function locks() {
  let last: Promise<unknown> = Promise.resolve();
  const request = (_name: string, work: () => Promise<unknown>): Promise<unknown> => {
    const mine = last.then(work, work);
    last = mine.catch(() => undefined);
    return mine;
  };
  return { request } as unknown as LockManager;
}

describe('taking turns', () => {
  test('the second one begins when the first one is done, even if that failed', async () => {
    const order: string[] = [];
    const shared = locks();
    const work = (name: string, fails = false) => async (): Promise<string> => {
      order.push(`${name} begins`);
      await Promise.resolve();
      order.push(`${name} ends`);
      if (fails) throw new Error('no connection');
      return name;
    };
    const [first, second] = await Promise.allSettled([inTurn('voice', work('first', true), shared), inTurn('voice', work('second'), shared)]);
    expect(order).toEqual(['first begins', 'first ends', 'second begins', 'second ends']);
    expect(first.status).toBe('rejected');
    expect(second).toEqual({ status: 'fulfilled', value: 'second' });
  });

  test('without locks everybody begins at once', async () => {
    expect(await inTurn('voice', async () => 'here', undefined)).toBe('here');
  });
});
