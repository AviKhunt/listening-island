import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { Storeroom } from '../src/app/storeroom';
import type { OfflineCopy } from '../src/offline/copy';
import type { HelperState } from '../src/shared/helper';
import { MODEL_CACHE, MODELS, type ModelName } from '../src/shared/models';
import { fakeCaches } from './fake-caches';

const ALL: readonly ModelName[] = ['voice', 'hearing', 'instinct', 'mind'];

/** What Mossback can learn, without the workers it would need. */
function fakeAbilities({ had = [], blocked = null, broken = [], tooLarge = new Set() }: { readonly had?: readonly ModelName[]; readonly blocked?: string | null; readonly broken?: readonly ModelName[]; readonly tooLarge?: ReadonlySet<ModelName> } = {}) {
  const states = new Map<ModelName, HelperState>();
  const known = new Set<ModelName>(had);
  const asked: ModelName[] = [];
  return {
    asked,
    had: (name: ModelName) => known.has(name),
    view: () => ALL.map((name) => ({ name, title: name, detail: '', state: states.get(name) ?? 'off', progress: states.get(name) === 'loading' ? 0.5 : 0, blocked: name === 'mind' ? blocked : null })),
    fetch: vi.fn(async (name: ModelName) => {
      asked.push(name);
      states.set(name, broken.includes(name) ? 'failed' : 'ready');
      if (!broken.includes(name) && !tooLarge.has(name)) known.add(name);
      return !broken.includes(name);
    }),
    // Like the real one, it leaves alone what never arrived.
    putAway: vi.fn((name: ModelName) => void (states.get(name) === 'ready' && states.set(name, 'off'))),
    forget: vi.fn(() => known.clear()),
    become: (name: ModelName, state: HelperState) => void states.set(name, state),
  };
}

function fakeCopy({ state = 'off' as HelperState, possible = true, works = true } = {}) {
  const copy = {
    state, possible, bytes: 31_400_000,
    look: vi.fn(async () => undefined),
    refresh: vi.fn(async (_onProgress?: (share: number) => void) => undefined),
    fetch: vi.fn(async (onProgress: (share: number) => void) => {
      copy.state = 'loading';
      onProgress(0.25);
      if (!works) {
        copy.state = 'failed';
        throw new Error('no connection');
      }
      onProgress(1);
      copy.state = 'ready';
    }),
    remove: vi.fn(async () => void (copy.state = 'off')),
  };
  return copy;
}

function setUp({ abilities = fakeAbilities(), copy = fakeCopy(), putsAway = true, looksOnly = false } = {}) {
  const changed = vi.fn();
  const { caches, addressesIn } = fakeCaches();
  const room = new Storeroom(abilities, copy as unknown as OfflineCopy, { putsAway, looksOnly, caches, onChange: changed });
  return { room, abilities, copy, changed, caches, addressesIn };
}

const total = 32 + ALL.reduce((sum, name) => sum + MODELS[name].megabytes, 0);

beforeEach(() => void vi.spyOn(console, 'warn').mockImplementation(() => undefined));
afterEach(() => void vi.restoreAllMocks());

test('whoever only looks leaves it to the other list on the page to bring the island up to date', async () => {
  const { room, copy } = setUp({ looksOnly: true });
  await room.look();
  expect(copy.look).toHaveBeenCalledOnce();
  expect(copy.refresh).not.toHaveBeenCalled();
});

describe('everything that can be downloaded', () => {
  test('is the island itself and what it can learn', () => {
    const { room } = setUp();
    expect(room.view().map(({ name }) => name)).toEqual(['program', ...ALL]);
    expect(room.view()[0]?.detail).toContain('32 MB');
    expect(room.megabytes).toBe(total);
    expect(room.share).toBe(0);
    expect(room.empty).toBe(true);
    expect(room.complete).toBe(false);
  });

  test('does not name a size that nobody knows', () => {
    const { room } = setUp({ copy: Object.assign(fakeCopy(), { bytes: 0 }) });
    expect(room.view()[0]?.detail).toBe('Keeps the whole island in this browser.');
    expect(room.megabytes).toBe(total - 32);
  });

  test('comes one after another when all of it is asked for', async () => {
    const { room, abilities, copy } = setUp();
    await room.fetchAll();
    expect(copy.fetch).toHaveBeenCalledOnce();
    expect(abilities.asked).toEqual(ALL);
    expect(room.megabytes).toBe(0);
    expect(room.share).toBe(1);
    expect(room.complete).toBe(true);
  });

  test('is put away again where nobody talks, and still counts as here', async () => {
    const { room, abilities } = setUp();
    expect(await room.fetch('voice')).toBe(true);
    expect(abilities.putAway).toHaveBeenCalledWith('voice');
    expect(room.view().find(({ name }) => name === 'voice')?.state).toBe('ready');
    expect(room.empty).toBe(false);
  });

  test('stays at hand in the game', async () => {
    const { room, abilities } = setUp({ putsAway: false, abilities: fakeAbilities({ had: ['voice'] }) });
    expect(room.view().find(({ name }) => name === 'voice')?.state, 'not ready before it has been loaded').toBe('off');
    await room.fetch('hearing');
    expect(abilities.putAway).not.toHaveBeenCalled();
  });

  test('does not include what this device cannot run', async () => {
    const { room, abilities } = setUp({ abilities: fakeAbilities({ blocked: 'Needs a graphics card.' }) });
    expect(room.megabytes).toBe(total - MODELS.mind.megabytes);
    await room.fetchAll();
    expect(abilities.asked).not.toContain('mind');
    expect(room.complete).toBe(true);
  });

  test('leaves out what is here already', async () => {
    const { room, abilities, copy } = setUp({ abilities: fakeAbilities({ had: ['voice', 'mind'] }), copy: fakeCopy({ state: 'ready' }) });
    expect(room.megabytes).toBe(MODELS.hearing.megabytes + MODELS.instinct.megabytes);
    await room.fetchAll();
    expect(copy.fetch).not.toHaveBeenCalled();
    expect(abilities.asked).toEqual(['hearing', 'instinct']);
  });

  test('shows how far along it is', async () => {
    const { room, abilities, copy, changed } = setUp();
    abilities.become('hearing', 'loading');
    expect(room.share).toBeCloseTo((MODELS.hearing.megabytes * 0.5) / total);
    expect(room.busy).toBe(true);
    copy.fetch.mockImplementation(async (onProgress) => {
      copy.state = 'loading';
      onProgress(0.5);
      expect(room.view()[0]?.progress).toBe(0.5);
      copy.state = 'ready';
    });
    await room.fetch('program');
    expect(changed).toHaveBeenCalled();
  });

  test('goes on with the rest when one part fails, and says which', async () => {
    const { room, abilities } = setUp({ copy: fakeCopy({ works: false }), abilities: fakeAbilities({ broken: ['hearing'] }) });
    await room.fetchAll();
    expect(abilities.asked).toEqual(ALL);
    expect(room.view().filter(({ state }) => state === 'failed').map(({ name }) => name)).toEqual(['program', 'hearing']);
    expect(room.complete).toBe(false);
  });

  test('says so when this browser had no room for a part of it', async () => {
    const tooLarge = new Set<ModelName>(['mind']);
    const { room } = setUp({ abilities: fakeAbilities({ tooLarge }) });
    const mind = () => room.view().find(({ name }) => name === 'mind')?.state;
    await room.fetchAll();
    expect(mind()).toBe('failed');
    expect(room.complete).toBe(false);
    tooLarge.delete('mind');
    expect(await room.fetch('mind')).toBe(true);
    expect(mind()).toBe('ready');
    expect(room.complete).toBe(true);
  });

  test('does not say that a part is here before it is certain', async () => {
    const { room, abilities } = setUp();
    abilities.fetch.mockImplementationOnce(async (name) => {
      abilities.become(name, 'ready');
      expect(room.view().find((view) => view.name === name)?.state).toBe('loading');
      return false;
    });
    await room.fetch('voice');
    expect(abilities.fetch).toHaveBeenCalledOnce();
  });

  test('is in use in the game even if there was no room for it', async () => {
    const { room } = setUp({ putsAway: false, abilities: fakeAbilities({ tooLarge: new Set(['voice']) }) });
    expect(await room.fetch('voice')).toBe(true);
    expect(room.view().find(({ name }) => name === 'voice')?.state).toBe('ready');
  });

  test('shows what is here before it asks for anything newer', async () => {
    const { room, copy, changed } = setUp();
    copy.look.mockImplementation(async () => void (copy.state = 'ready'));
    copy.refresh.mockImplementation(async (onProgress) => {
      expect(room.view()[0]?.state).toBe('ready');
      expect(changed).toHaveBeenCalledOnce();
      copy.state = 'loading';
      onProgress?.(0.5);
      expect(room.view()[0]?.progress).toBe(0.5);
      expect(changed).toHaveBeenCalledTimes(2);
      copy.state = 'ready';
    });
    await room.look();
    expect(copy.refresh).toHaveBeenCalledOnce();
    expect(changed).toHaveBeenCalledTimes(3);
  });

  test('can be deleted, all of it', async () => {
    const { room, abilities, copy, caches, addressesIn } = setUp();
    await caches.open(MODEL_CACHE);
    await room.fetchAll();
    expect(room.removable).toBe(true);
    await room.clear();
    expect(copy.remove).toHaveBeenCalledOnce();
    expect(addressesIn(MODEL_CACHE)).toBeNull();
    expect(room.removable).toBe(false);
    expect(abilities.forget).toHaveBeenCalledOnce();
    expect(room.empty).toBe(true);
    expect(room.megabytes).toBe(total);
  });

  test('what a failed download left behind can be deleted as well, even at a later visit', async () => {
    const { room, abilities, caches } = setUp({ abilities: fakeAbilities({ broken: ['hearing'] }) });
    await room.look();
    expect(room.removable).toBe(false);
    abilities.fetch.mockImplementationOnce(async () => {
      await (await caches.open(MODEL_CACHE)).put('https://huggingface.co/a/part.onnx', new Response('x'));
      return false;
    });
    await room.fetch('hearing');
    expect(room.empty).toBe(true);
    expect(room.removable).toBe(true);

    const later = new Storeroom(fakeAbilities(), fakeCopy() as unknown as OfflineCopy, { putsAway: true, caches, onChange: () => undefined });
    await later.look();
    expect(later.removable).toBe(true);
    await later.clear();
    expect(later.removable).toBe(false);
  });

  test('a browser that will not say what it keeps still shows the page', async () => {
    const closed = { has: async () => { throw new DOMException('no', 'SecurityError'); } } as unknown as CacheStorage;
    const room = new Storeroom(fakeAbilities(), fakeCopy() as unknown as OfflineCopy, { putsAway: true, caches: closed, onChange: () => undefined });
    await room.look();
    expect(room.removable).toBe(false);
  });

  test('a browser that keeps no pages can still have the rest', async () => {
    const { room, copy } = setUp({ copy: fakeCopy({ possible: false }) });
    expect(room.view()[0]?.blocked).toMatch(/keep/);
    await room.fetchAll();
    expect(copy.fetch).not.toHaveBeenCalled();
    expect(room.complete).toBe(true);
  });
});
