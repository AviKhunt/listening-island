import { describe, expect, test, vi } from 'vitest';
import { Helper, type Hired, type Port } from '../src/shared/helper';
import { serve, type Skill } from '../src/shared/serve';

/** Joins a helper to its worker inside one thread. */
function pair<Q, A>(skill: Skill<Q, A>): Helper<Q, A> {
  const page: Hired = { postMessage: (m) => queueMicrotask(() => worker.onmessage?.({ data: structuredClone(m) as never })), onmessage: null, onerror: null, terminate: () => undefined };
  const worker: Port = { postMessage: (m) => queueMicrotask(() => page.onmessage?.({ data: structuredClone(m) as never })), onmessage: null };
  serve(skill, worker);
  return new Helper<Q, A>(() => page);
}
const collect = async <T>(all: AsyncIterable<T>): Promise<T[]> => {
  const out: T[] = [];
  for await (const x of all) out.push(x);
  return out;
};
const echo: Skill<string, string> = {
  load: async (progress) => { progress(5, 10); progress(10, 10); },
  async *answer(ask) { yield* ask.split(' '); },
};

/** A helper whose worker can be made to fall over. */
function fragile() {
  const crew: (Hired & { readonly terminate: ReturnType<typeof vi.fn> })[] = [];
  const helper = new Helper<string, string>(() => {
    const worker = { postMessage: vi.fn(), onmessage: null, onerror: null, terminate: vi.fn() };
    crew.push(worker);
    return worker;
  });
  const says = (message: unknown): void => crew.at(-1)?.onmessage?.({ data: message as never });
  return { helper, crew, says, crash: (message?: string): void => crew.at(-1)?.onerror?.({ message }) };
}

describe('a worker that falls over', () => {
  test('on the way is a failure, not an endless wait, and the next try gets a new one', async () => {
    const { helper, crew, says, crash } = fragile();
    const first = helper.load();
    crash('out of memory');
    await expect(first).rejects.toThrow('out of memory');
    expect(helper.state).toBe('failed');
    expect(crew[0].terminate).toHaveBeenCalledOnce();
    const second = helper.load();
    says({ kind: 'ready' });
    await second;
    expect(crew).toHaveLength(2);
    expect(helper.state).toBe('ready');
  });

  test('without saying why, as when its file is missing, still gets an explanation', async () => {
    const { helper, crash } = fragile();
    const loading = helper.load();
    crash();
    await expect(loading).rejects.toThrow(/could not be started/);
  });

  test('in the middle of an answer lets go of whoever is waiting', async () => {
    const { helper, says, crash } = fragile();
    const loading = helper.load();
    says({ kind: 'ready' });
    await loading;
    const answers = Promise.allSettled([collect(helper.ask('one')), collect(helper.ask('two'))]);
    await Promise.resolve();
    crash('the graphics card is gone');
    expect((await answers).map((a) => a.status)).toEqual(['rejected', 'rejected']);
    expect(helper.state).toBe('failed');
    await expect(collect(helper.ask('three'))).rejects.toThrow(/not ready/);
  });
});

describe('a worker that is not needed any more', () => {
  test('is let go, and the next one is ready as soon as it is asked for', async () => {
    const { helper, crew, says } = fragile();
    const first = helper.load();
    says({ kind: 'ready' });
    await first;
    helper.dismiss();
    expect(crew[0].terminate).toHaveBeenCalledOnce();
    expect(helper.state).toBe('off');
    const second = helper.load();
    says({ kind: 'ready' });
    await second;
    expect(crew).toHaveLength(2);
  });

  test('is left alone while it is still arriving', () => {
    const { helper, crew } = fragile();
    void helper.load();
    helper.dismiss();
    expect(crew[0].terminate).not.toHaveBeenCalled();
    expect(helper.state).toBe('loading');
  });
});

describe('a helper in a worker', () => {
  test('reports progress, becomes ready, and answers in parts', async () => {
    const helper = pair(echo);
    const seen: number[] = [];
    await helper.load((share) => seen.push(share));
    expect(seen).toEqual([0.5, 1]);
    expect(helper.state).toBe('ready');
    expect(await collect(helper.ask('one two three'))).toEqual(['one', 'two', 'three']);
  });

  test('answers one question at a time, in order', async () => {
    const helper = pair(echo);
    await helper.load();
    expect(await Promise.all([collect(helper.ask('a b')), collect(helper.ask('c'))])).toEqual([['a', 'b'], ['c']]);
  });

  test('loads once, however often it is asked to', async () => {
    const load = vi.fn(async () => undefined);
    const helper = pair({ ...echo, load });
    await Promise.all([helper.load(), helper.load()]);
    expect(load).toHaveBeenCalledTimes(1);
  });

  test('says so when loading fails, and can try again', async () => {
    let tries = 0;
    const helper = pair({ ...echo, load: async () => { if (++tries === 1) throw new Error('no connection'); } });
    await expect(helper.load()).rejects.toThrow('no connection');
    expect(helper.state).toBe('failed');
    await helper.load();
    expect(helper.state).toBe('ready');
  });

  test('passes on an error in the middle of an answer', async () => {
    const helper = pair<string, string>({ load: async () => undefined, async *answer() { yield 'a'; throw new Error('lost'); } });
    await helper.load();
    await expect(collect(helper.ask('x'))).rejects.toThrow('lost');
  });

  test('stops the worker when nobody is listening any more', async () => {
    let made = 0;
    const helper = pair<string, number>({ load: async () => undefined, async *answer(_, stopped) { while (!stopped() && made < 1000) { made++; await new Promise((r) => setTimeout(r)); yield made; } } });
    await helper.load();
    for await (const n of helper.ask('count')) if (n >= 3) break;
    await new Promise((r) => setTimeout(r, 30));
    expect(made).toBeLessThan(20);
  });

  test('gives up on an answer that never begins', async () => {
    const helper = pair<string, string>({ load: async () => undefined, async *answer() { await new Promise(() => undefined); } });
    await helper.load();
    await expect(collect(helper.ask('x', { patience: 20 }))).rejects.toThrow(/too long/);
  });
});
