import { expect, test } from 'vitest';
import { together } from '../src/shared/together';

async function* upTo(count: number): AsyncGenerator<number> {
  for (let n = 1; n <= count; n++) yield n;
}
const all = async (things: AsyncIterable<readonly number[]>): Promise<(readonly number[])[]> => {
  const got: (readonly number[])[] = [];
  for await (const some of things) got.push(some);
  return got;
};

test.each([
  [5, 2, [[1, 2], [3, 4], [5]]], [4, 2, [[1, 2], [3, 4]]], [1, 2, [[1]]], [0, 2, []], [3, 1, [[1], [2], [3]]],
])('%i things, %i at a time: none is lost and none comes twice', async (count, atATime, expected) => {
  expect(await all(together(upTo(count), atATime))).toEqual(expected);
});

test('does not ask for more than it needs', async () => {
  let made = 0;
  const things = (async function* () {
    for (;;) yield ++made;
  })();
  await together(things, 2).next();
  expect(made).toBe(2);
});
