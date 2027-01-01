/** Passes things on so many at a time, in their order, and at the end whatever is left. */
export async function* together<T>(things: AsyncIterable<T>, count: number): AsyncGenerator<readonly T[]> {
  let held: readonly T[] = [];
  for await (const thing of things) {
    held = [...held, thing];
    if (held.length < count) continue;
    yield held;
    held = [];
  }
  if (held.length > 0) yield held;
}
