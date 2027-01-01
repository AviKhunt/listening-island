import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { Abilities, FOR_TALKING, forgetLost } from '../src/app/abilities';
import type { IsKept } from '../src/shared/kept';
import { MODELS } from '../src/shared/models';

/** Stands in for the real workers: says it is ready as soon as it is asked to load, unless its file is in `broken` or `crashing`. */
const broken = new Set<string>();
const crashing = new Set<string>();
let hired: string[] = [];
let told: string[] = [];

class FakeWorker {
  onmessage: ((event: { readonly data: unknown }) => void) | null = null;
  onerror: ((event: { readonly message?: string }) => void) | null = null;
  readonly terminate = (): void => undefined;
  private readonly name: string;

  constructor(url: URL) {
    this.name = /([a-z]+)\.worker/.exec(url.href)?.[1] ?? '';
    hired = [...hired, this.name];
  }

  postMessage({ kind, id }: { readonly kind: string; readonly id?: number }): void {
    told = [...told, `${this.name} ${kind}`];
    if (kind === 'ask') queueMicrotask(() => [{ kind: 'part', id, part: { topic: 'rain' } }, { kind: 'end', id }].forEach((data) => this.onmessage?.({ data })));
    if (kind !== 'load') return;
    if (crashing.has(this.name)) {
      queueMicrotask(() => this.onerror?.({ message: 'out of memory' }));
      return;
    }
    const answers = broken.has(this.name) ? [{ kind: 'failed', why: 'no connection' }] : [{ kind: 'progress', loaded: 1, total: 2 }, { kind: 'ready' }];
    queueMicrotask(() => answers.forEach((data) => this.onmessage?.({ data })));
  }
}

const shelf = (saved?: string) => {
  const kept = new Map(saved === undefined ? [] : [['mossback.abilities', saved]]);
  return { kept, getItem: (key: string) => kept.get(key) ?? null, setItem: (key: string, value: string) => void kept.set(key, value), removeItem: (key: string) => void kept.delete(key) };
};

const always: IsKept = async () => true;
const learner = ({ saved = shelf(), blocked = null, isKept = always }: { readonly saved?: ReturnType<typeof shelf>; readonly blocked?: string | null; readonly isKept?: IsKept } = {}) => new Abilities(saved, blocked, () => undefined, isKept);

beforeEach(() => {
  broken.clear();
  crashing.clear();
  hired = [];
  told = [];
  vi.stubGlobal('Worker', FakeWorker);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('what Mossback can learn to do', () => {
  test('what another tab is fetching already is waited for, and not fetched as well', async () => {
    let free = (): void => undefined;
    const held = new Promise<void>((resolve) => (free = resolve));
    vi.stubGlobal('navigator', { locks: { request: async (_: string, work: () => Promise<unknown>) => held.then(work) } });
    const abilities = learner();
    const fetching = abilities.fetch('voice');
    await Promise.resolve();
    expect(abilities.stateOf('voice'), 'for whoever looks at the list').toBe('loading');
    expect(told).toEqual([]);
    free();
    expect(await fetching).toBe(true);
    expect(abilities.stateOf('voice')).toBe('ready');
    expect(told).toEqual(['speech load']);
  });

  test('nothing is downloaded until somebody asks', async () => {
    const abilities = learner();
    await abilities.recall();
    expect(hired).toEqual([]);
    expect(abilities.megabytesToTalk).toBe(MODELS.voice.megabytes + MODELS.hearing.megabytes + MODELS.instinct.megabytes);
  });

  test('whatever was fetched on an earlier visit comes back by itself, the most useful first', async () => {
    const saved = shelf();
    const before = learner({ saved });
    await before.fetch('mind');
    await before.fetchAll(FOR_TALKING);
    hired = [];
    const abilities = learner({ saved });
    expect(abilities.megabytesToTalk).toBe(0);
    await abilities.recall();
    expect(hired).toEqual(['speech', 'hearing', 'instinct', 'language']);
    expect(abilities.stateOf('mind')).toBe('ready');
  });

  test('a remark is matched by its meaning, and the worker is left to finish', async () => {
    const abilities = learner();
    expect(abilities.helpers().grasp).toBeUndefined();
    await abilities.fetch('instinct');
    expect(await abilities.helpers().grasp?.('it is wet out there', false)).toEqual({ topic: 'rain' });
    expect(told).toEqual(['instinct load', 'instinct ask']);
  });

  describe('the language model never answers without the one that notices when somebody needs real help', () => {
    test('so the two arrive together, and that is said beforehand', async () => {
      const abilities = learner();
      const detail = () => abilities.view().find(({ name }) => name === 'mind')?.detail ?? '';
      expect(abilities.megabytesFor('mind')).toBe(MODELS.mind.megabytes + MODELS.instinct.megabytes);
      expect(detail()).toMatch(/^764 MB, plus 24 MB for “Catch your meaning”\. /);
      expect(await abilities.fetch('mind')).toBe(true);
      expect([...hired].sort()).toEqual(['instinct', 'language']);
      expect(abilities.megabytesFor('mind')).toBe(MODELS.mind.megabytes);
      expect(detail()).toMatch(/^764 MB\. /);
      expect(abilities.helpers().ponder).toBeDefined();
    });

    test('nothing is fetched twice when that one is here already', async () => {
      const abilities = learner();
      await abilities.fetch('instinct');
      await abilities.fetch('mind');
      expect(hired).toEqual(['instinct', 'language']);
    });

    test('and while it is missing, Mossback uses its own words', async () => {
      const abilities = learner();
      broken.add('instinct');
      await abilities.fetch('mind');
      expect(abilities.stateOf('mind')).toBe('ready');
      expect(abilities.helpers().ponder).toBeUndefined();
      broken.clear();
      await abilities.fetch('instinct');
      expect(abilities.helpers().ponder).toBeDefined();
    });

    test('both are put away on a page where nobody talks', async () => {
      const abilities = learner();
      await abilities.fetch('mind');
      abilities.putAway('mind');
      expect(['instinct', 'mind'].map((name) => abilities.stateOf(name as 'mind'))).toEqual(['off', 'off']);
    });

    test('and when the browser has thrown that one away, neither comes back without being asked for', async () => {
      const saved = shelf('["voice","instinct","mind"]');
      await forgetLost(saved, async (name) => name !== 'instinct');
      await learner({ saved }).recall();
      expect(hired).toEqual(['speech']);
    });
  });

  test('the language model is left alone on a device that cannot run it', async () => {
    const abilities = learner({ saved: shelf('["mind"]'), blocked: 'Needs a graphics card.' });
    await abilities.recall();
    expect(hired).toEqual([]);
    expect(abilities.view().find(({ name }) => name === 'mind')?.blocked).toBe('Needs a graphics card.');
  });

  test('a failed download is reported, not remembered, and can be tried again', async () => {
    const saved = shelf();
    const abilities = learner({ saved });
    broken.add('speech');
    expect(await abilities.fetch('voice')).toBe(false);
    expect(abilities.stateOf('voice')).toBe('failed');
    expect(saved.kept.size).toBe(0);
    broken.clear();
    expect(await abilities.fetch('voice')).toBe(true);
    expect(abilities.had('voice')).toBe(true);
  });

  test('one that this browser had no room for works now, and is not taken for granted later', async () => {
    const saved = shelf();
    const abilities = learner({ saved, isKept: async () => false });
    expect(await abilities.fetch('voice')).toBe(true);
    expect(abilities.stateOf('voice')).toBe('ready');
    expect(abilities.had('voice')).toBe(false);
    expect(saved.kept.size).toBe(0);
  });

  test('what the browser has thrown away has to be asked for again', async () => {
    const saved = shelf('["voice","mind"]');
    await forgetLost(saved, async (name) => name === 'voice');
    expect(saved.kept.get('mossback.abilities')).toBe('["voice"]');
    await learner({ saved }).recall();
    expect(hired, 'nothing large is downloaded without being asked for').toEqual(['speech']);
    await forgetLost(saved, async () => false);
    expect(saved.kept.size).toBe(0);
  });

  test('one that falls over does not hold up the ones after it', async () => {
    const abilities = learner();
    crashing.add('speech');
    await abilities.fetchAll(FOR_TALKING);
    expect(FOR_TALKING.map((name) => abilities.stateOf(name))).toEqual(['failed', 'ready', 'ready']);
  });

  test.each(['not json', '{"voice":true}', '["voice","something else",7]'])('a damaged record does no harm: %s', async (saved) => {
    const abilities = learner({ saved: shelf(saved) });
    await abilities.recall();
    expect(hired.every((name) => name === 'speech')).toBe(true);
  });

  test('what has arrived can be put away, and is still here for later', async () => {
    const abilities = learner();
    await abilities.fetch('voice');
    abilities.putAway('voice');
    expect(abilities.stateOf('voice')).toBe('off');
    expect(abilities.had('voice')).toBe(true);
  });

  test('once the downloads are deleted, it forgets that it had them', async () => {
    const saved = shelf();
    const abilities = learner({ saved });
    await abilities.fetch('voice');
    abilities.forget();
    expect(abilities.had('voice')).toBe(false);
    expect(abilities.shareOf('voice')).toBe(0);
    expect(saved.kept.size).toBe(0);
  });

  test('it hums until its voice has arrived', async () => {
    const abilities = learner();
    const pieces: Float32Array[] = [];
    for await (const piece of abilities.speak('Hello, small one.')) pieces.push(piece);
    expect(pieces).toHaveLength(1);
    expect(pieces[0]?.some((sample) => Math.abs(sample) > 0.01)).toBe(true);
  });
});
