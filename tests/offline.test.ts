import { describe, expect, test, vi } from 'vitest';
import { answer, wayFor } from '../src/offline/answer';
import { OfflineCopy } from '../src/offline/copy';
import { readProgram, type Program } from '../src/offline/program';
import { fakeCaches } from './fake-caches';

const ROOT = 'https://mossback.example/';
const file = (path: string, bytes = 4) => ({ path, bytes });
const FIRST: Program = { files: [file('assets/play-1.js'), file('assets/ort-1.wasm', 6)], pages: [file(''), file('play/')] };
const SECOND: Program = { files: [file('assets/play-2.js'), file('assets/ort-1.wasm', 6)], pages: [file('', 5), file('play/', 5)] };

const addressOf = (request: RequestInfo | URL): string => new URL(typeof request === 'object' && 'url' in request ? request.url : request, ROOT).href;

/** The site as it is online, which may change, and may not be there. */
function online(first: Program) {
  const site = { program: first, broken: new Set<string>(), asked: [] as string[] };
  const fetch = vi.fn(async (request: RequestInfo | URL, _init?: RequestInit) => {
    const path = addressOf(request).replace(ROOT, '');
    site.asked = [...site.asked, path];
    if (site.broken.has(path)) return new Response('gone', { status: 404 });
    if (path === 'program.json') return Response.json(site.program);
    const known = [...site.program.files, ...site.program.pages].find((f) => f.path === path);
    return known ? new Response('x'.repeat(known.bytes), { headers: { 'Content-Type': 'text/plain', 'Cross-Origin-Embedder-Policy': 'require-corp' } }) : new Response('', { status: 404 });
  });
  return { site, fetch };
}

function visit(first = FIRST) {
  const { site, fetch } = online(first);
  const { caches, addressesIn } = fakeCaches(ROOT);
  const paths = (): string[] => (addressesIn('mossback-program') ?? []).map((url) => url.replace(ROOT, ''));
  const registration = { unregister: vi.fn(async () => true) };
  const workers = { register: vi.fn(async () => registration), getRegistration: vi.fn(async () => registration), ready: Promise.resolve(registration) };
  const copy = () => new OfflineCopy({ root: new URL(ROOT), fetch, caches, workers: workers as unknown as ServiceWorkerContainer });
  return { site, fetch, workers, registration, copy, caches, paths, isThere: () => addressesIn('mossback-program') !== null };
}

describe('the list of everything the site is made of', () => {
  test('is read as it was written', () => {
    expect(readProgram(JSON.parse(JSON.stringify(FIRST)))).toEqual(FIRST);
  });

  test.each([null, [], {}, { files: [] }, { files: [{ path: 1, bytes: 2 }], pages: [] }, { files: [{ path: 'a', bytes: 'b' }], pages: [] }, { files: [], pages: [{ path: 'a', bytes: 1, mark: 2 }] }, { files: [{ path: 'https://elsewhere.example/x.js', bytes: 1 }], pages: [] }, { files: [{ path: '../x.js', bytes: 1 }], pages: [] }])('anything else is refused: %j', (value) => {
    expect(() => readProgram(value)).toThrow(/list/);
  });
});

describe('a copy that works without a connection', () => {
  test('is not there until somebody asks for it, but says how large it would be', async () => {
    const { copy, paths, workers } = visit();
    const mine = copy();
    await mine.look();
    expect(mine.state).toBe('off');
    expect(mine.bytes).toBe(18);
    expect(paths()).toEqual([]);
    expect(workers.register).not.toHaveBeenCalled();
  });

  test('holds every file and page, with the headers they came with', async () => {
    const { copy, paths, caches, workers } = visit();
    const mine = copy();
    const shares: number[] = [];
    await mine.fetch((share) => shares.push(share));
    expect(mine.state).toBe('ready');
    expect(paths()).toEqual(['', 'assets/ort-1.wasm', 'assets/play-1.js', 'play/', 'program.json']);
    const page = await (await caches.open('mossback-program')).match(`${ROOT}play/`);
    expect(page?.headers.get('Cross-Origin-Embedder-Policy')).toBe('require-corp');
    expect(shares.every((s, i) => i === 0 || s >= shares[i - 1]!)).toBe(true);
    expect(shares.at(-1)).toBe(1);
    expect(workers.register).toHaveBeenCalledWith(new URL('sw.js', ROOT), { scope: ROOT });
  });

  test('is not ready before somebody is there to hand it out', async () => {
    const { copy, workers, registration } = visit();
    let arrive = (): void => undefined;
    workers.ready = new Promise((resolve) => (arrive = () => resolve(registration)));
    const mine = copy();
    const fetching = mine.fetch();
    await vi.waitFor(() => expect(workers.register).toHaveBeenCalled());
    await new Promise((later) => setTimeout(later));
    expect(mine.state).toBe('loading');
    arrive();
    await fetching;
    expect(mine.state).toBe('ready');
  });

  test('is recognised on the next visit', async () => {
    const { copy } = visit();
    await copy().fetch();
    const later = copy();
    await later.look();
    expect(later.state).toBe('ready');
  });

  test('is only complete once everything has arrived, and can be tried again', async () => {
    const { copy, site, paths } = visit();
    const mine = copy();
    site.broken.add('play/');
    await expect(mine.fetch()).rejects.toThrow(/play/);
    expect(mine.state).toBe('failed');
    expect(paths()).not.toContain('program.json');
    site.broken.clear();
    site.asked = [];
    await mine.fetch();
    expect(mine.state).toBe('ready');
    expect(site.asked, 'what had arrived is not fetched twice').not.toContain('assets/ort-1.wasm');
  });

  test('whatever can arrive has arrived before it says that something did not', async () => {
    const { copy, site, fetch, paths } = visit();
    const steady = fetch.getMockImplementation()!;
    site.broken.add('assets/play-1.js');
    fetch.mockImplementation(async (request, init) => {
      if (addressOf(request).endsWith('.wasm')) await new Promise((later) => setTimeout(later, 5));
      return steady(request, init);
    });
    await expect(copy().fetch()).rejects.toThrow(/play-1/);
    expect(paths()).toContain('assets/ort-1.wasm');
  });

  test('a file is put away only once all of it is here, because a nearly full disk refuses it otherwise', async () => {
    const { copy, fetch, caches } = visit();
    const steady = fetch.getMockImplementation()!;
    let arrived = false;
    const slowly = new ReadableStream<Uint8Array>({
      async pull(passage) {
        await new Promise((later) => setTimeout(later, 5));
        if (arrived) return passage.close();
        passage.enqueue(new Uint8Array(6));
        arrived = true;
      },
    });
    fetch.mockImplementation(async (request, init) => (addressOf(request).endsWith('.wasm') ? new Response(slowly) : steady(request, init)));
    const cupboard = await caches.open('mossback-program');
    const put = cupboard.put.bind(cupboard);
    const whole: boolean[] = [];
    vi.spyOn(caches, 'open').mockResolvedValue({
      ...cupboard,
      keys: () => cupboard.keys(),
      put: (request: RequestInfo | URL, response: Response) => {
        if (addressOf(request).endsWith('.wasm')) whole.push(arrived);
        return put(request, response);
      },
    } as Cache);
    await copy().fetch();
    expect(whole).toEqual([true]);
  });

  test('asked for twice, it is fetched once', async () => {
    const { copy, site } = visit();
    const mine = copy();
    await Promise.all([mine.fetch(), mine.fetch()]);
    expect(site.asked.filter((path) => path === 'assets/play-1.js')).toHaveLength(1);
  });

  test('keeps up with the site, and fetches only what is new', async () => {
    const { copy, site, paths } = visit();
    await copy().fetch();
    site.asked = [];
    await copy().refresh();
    expect(site.asked).toEqual(['program.json']);
    site.program = SECOND;
    site.asked = [];
    await copy().refresh();
    expect(paths()).toContain('assets/play-2.js');
    expect(site.asked).not.toContain('assets/ort-1.wasm');
  });

  test('an older version goes at the next visit, because a page of it may still be open', async () => {
    const { copy, site, paths } = visit();
    await copy().fetch();
    site.program = SECOND;
    await copy().refresh();
    expect(paths()).toContain('assets/play-1.js');
    await copy().refresh();
    expect(paths()).toEqual(['', 'assets/ort-1.wasm', 'assets/play-2.js', 'play/', 'program.json']);
  });

  /** On a bad connection the worker hands out whatever is kept, unless it has been told to stay out of it. */
  const withTiredWorker = ({ fetch, caches }: Pick<ReturnType<typeof visit>, 'fetch' | 'caches'>): void => {
    const site = fetch.getMockImplementation();
    fetch.mockImplementation(async (request, init) => {
      const kept = wayFor(new Request(addressOf(request), init), ROOT) && (await (await caches.open('mossback-program')).match(request));
      return kept || site!(request, init);
    });
  };

  test('an update comes straight from the site, never from the copy it is meant for', async () => {
    const around = visit();
    await around.copy().fetch();
    withTiredWorker(around);
    around.site.program = SECOND;
    await around.copy().refresh();
    const cupboard = await around.caches.open('mossback-program');
    expect(await (await cupboard.match(`${ROOT}play/`))?.text(), 'the new page').toHaveLength(5);
    expect(around.paths()).toContain('assets/play-2.js');
  });

  test('a site that changes meanwhile is copied once more, so that pages and files belong together', async () => {
    const { copy, site, fetch, paths, caches } = visit();
    const steady = fetch.getMockImplementation()!;
    fetch.mockImplementation(async (request, init) => {
      if (addressOf(request) === `${ROOT}play/`) site.program = SECOND;
      return steady(request, init);
    });
    const mine = copy();
    await mine.fetch();
    expect(mine.state).toBe('ready');
    expect(paths()).toContain('assets/play-2.js');
    expect(await (await (await caches.open('mossback-program')).match(`${ROOT}program.json`))?.json()).toEqual(SECOND);
  });

  test('neither does it matter if the old files are gone by then', async () => {
    const { copy, site, fetch, paths } = visit();
    const steady = fetch.getMockImplementation()!;
    fetch.mockImplementation(async (request, init) => {
      if (addressOf(request) === `${ROOT}assets/play-1.js`) site.program = SECOND;
      return steady(request, init);
    });
    await copy().fetch();
    expect(paths()).toContain('assets/play-2.js');
  });

  test('a site that never settles is given up on', async () => {
    const { copy, fetch } = visit();
    let version = 0;
    fetch.mockImplementation(async (request) => (addressOf(request).endsWith('program.json') ? Response.json({ files: [file(`assets/play-${version++}.js`)], pages: [] }) : new Response('xxxx')));
    const mine = copy();
    await expect(mine.fetch()).rejects.toThrow(/changing/);
    expect(mine.state).toBe('failed');
  });

  test('shows that a newer version is on its way', async () => {
    const { copy, site } = visit();
    await copy().fetch();
    site.program = SECOND;
    const mine = copy();
    const seen: string[] = [];
    await mine.refresh((share) => seen.push(`${mine.state} ${share > 0 ? 'some' : 'none'}`));
    expect(seen[0]).toBe('loading none');
    expect(mine.state).toBe('ready');
  });

  test('looking at it does not hide that it is still arriving', async () => {
    const { copy, site } = visit();
    await copy().fetch();
    site.program = SECOND;
    const mine = copy();
    const seen: string[] = [];
    await mine.refresh(() => void mine.look().then(() => seen.push(mine.state)));
    expect(seen[0]).toBe('loading');
  });

  test('a list that makes no sense counts as no copy', async () => {
    const warned = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { copy, caches, site } = visit();
    await copy().fetch();
    await (await caches.open('mossback-program')).put(`${ROOT}program.json`, new Response('<!doctype html>'));
    site.asked = [];
    const mine = copy();
    await mine.refresh();
    await mine.look();
    expect(mine.state).toBe('off');
    expect(warned).toHaveBeenCalled();
    warned.mockRestore();
  });

  test('deleted while it asks for a newer version, it stays deleted', async () => {
    const { copy, site, isThere } = visit();
    const mine = copy();
    await mine.fetch();
    site.program = SECOND;
    const refreshing = mine.refresh();
    await mine.remove();
    await refreshing;
    expect(mine.state).toBe('off');
    expect(isThere()).toBe(false);
  });

  test('nothing is refreshed for somebody who never asked for a copy, or has no connection', async () => {
    const { copy, site, paths, fetch } = visit();
    await copy().refresh();
    expect(site.asked).toEqual([]);
    await copy().fetch();
    const before = paths();
    fetch.mockRejectedValue(new TypeError('Failed to fetch'));
    const mine = copy();
    await mine.refresh();
    expect(mine.state).toBe('ready');
    expect(paths()).toEqual(before);
  });

  test('can be deleted', async () => {
    const { copy, isThere, registration } = visit();
    const mine = copy();
    await mine.fetch();
    await mine.remove();
    expect(mine.state).toBe('off');
    expect(isThere()).toBe(false);
    expect(registration.unregister).toHaveBeenCalled();
  });

  test('a browser that keeps nothing says so instead of failing', async () => {
    const mine = new OfflineCopy({ root: new URL(ROOT), fetch: vi.fn(), caches: undefined, workers: undefined });
    await mine.look();
    expect(mine.possible).toBe(false);
    await expect(mine.fetch()).rejects.toThrow(/keep/);
    await expect(mine.refresh()).resolves.toBeUndefined();
    await expect(mine.remove()).resolves.toBeUndefined();
  });
});

describe('who answers when the site is asked for something', () => {
  const ask = (path: string, init?: RequestInit): Request => new Request(new URL(path, ROOT), init);

  test('files whose names change with their contents come from the copy, and pages from the site', () => {
    expect(wayFor(ask('assets/play-1.js'), ROOT)).toBe('kept');
    expect(wayFor(ask('play/?quality=low'), ROOT)).toBe('fresh');
    expect(wayFor(ask('favicon.svg'), ROOT)).toBe('fresh');
  });

  test('films, other sites and anything that is sent are left alone', () => {
    expect(wayFor(ask('assets/film-1.mp4', { headers: { Range: 'bytes=0-' } }), ROOT)).toBeNull();
    expect(wayFor(ask('https://huggingface.co/model.onnx'), ROOT)).toBeNull();
    expect(wayFor(ask('play/', { method: 'POST' }), ROOT)).toBeNull();
    expect(wayFor(ask('play/', { cache: 'no-store' }), ROOT), 'whoever fills the copy').toBeNull();
  });

  const kept = async (path: string, text: string) => {
    const { caches } = fakeCaches();
    const cache = await caches.open('mossback-program');
    await cache.put(new URL(path, ROOT), new Response(text));
    return cache;
  };
  const textOf = async (response: Promise<Response>): Promise<string> => (await response).text();

  test('a kept file is not asked for again', async () => {
    const fetch = vi.fn();
    expect(await textOf(answer(ask('assets/a.js'), 'kept', { cache: await kept('assets/a.js', 'kept'), fetch }))).toBe('kept');
    expect(fetch).not.toHaveBeenCalled();
  });

  test('a file that was not kept is fetched', async () => {
    expect(await textOf(answer(ask('assets/b.js'), 'kept', { cache: await kept('assets/a.js', 'kept'), fetch: async () => new Response('site') }))).toBe('site');
  });

  test('a page is the newest there is, or the kept one without a connection', async () => {
    const cache = await kept('play/', 'kept');
    expect(await textOf(answer(ask('play/?quality=low'), 'fresh', { cache, fetch: async () => new Response('site') }))).toBe('site');
    expect(await textOf(answer(ask('play/?quality=low'), 'fresh', { cache, fetch: () => Promise.reject(new TypeError('Failed to fetch')) }))).toBe('kept');
    expect(await textOf(answer(ask('play/'), 'fresh', { cache, fetch: async () => new Response('', { status: 503 }) }))).toBe('kept');
  });

  test('on a bad connection the kept page does not wait for ever', async () => {
    vi.useFakeTimers();
    const page = textOf(answer(ask('play/'), 'fresh', { cache: await kept('play/', 'kept'), fetch: () => new Promise(() => undefined) }));
    await vi.advanceTimersByTimeAsync(10_000);
    expect(await page).toBe('kept');
    vi.useRealTimers();
  });

  test('without a connection and without a copy there is no answer', async () => {
    await expect(answer(ask('privacy/'), 'fresh', { cache: await kept('play/', 'kept'), fetch: () => Promise.reject(new TypeError('Failed to fetch')) })).rejects.toThrow();
  });
});
