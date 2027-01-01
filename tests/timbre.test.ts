import { describe, expect, test, vi } from 'vitest';
import { MODEL_CACHE, MODELS } from '../src/shared/models';
import { fetchTimbre } from '../src/voice/timbre';

const SOUND = Float32Array.from([0.5, -0.25, 0.125]);

function browser(answer: () => Response = () => new Response(SOUND.slice())) {
  const opened = new Map<string, Map<string, Response>>();
  const open = async (name: string) => {
    const files = opened.get(name) ?? new Map<string, Response>();
    opened.set(name, files);
    return { match: async (url: string) => files.get(url)?.clone(), put: async (url: string, response: Response) => void files.set(url, response) };
  };
  return { opened, caches: { open } as unknown as CacheStorage, fetch: vi.fn(async (_url: string) => answer()) };
}

describe('the sound of its voice', () => {
  test('is kept with the rest of the model, so that whoever deletes the model deletes it too', async () => {
    const { opened, ...around } = browser();
    expect(await fetchTimbre(around)).toEqual(SOUND);
    expect([...opened.keys()]).toEqual([MODEL_CACHE]);
  });

  test('comes from the exact version of the model that was agreed to', async () => {
    const { repo, revision, apart: [timbre] } = MODELS.voice;
    const { fetch, caches } = browser();
    await fetchTimbre({ fetch, caches });
    expect(fetch).toHaveBeenCalledWith(`https://huggingface.co/${repo}/resolve/${revision}/${timbre}`);
  });

  test('needs no connection the second time', async () => {
    const { fetch, caches } = browser();
    await fetchTimbre({ fetch, caches });
    expect(await fetchTimbre({ fetch, caches })).toEqual(SOUND);
    expect(fetch).toHaveBeenCalledOnce();
  });

  test.each([
    ['has no room for it', async () => ({ match: async () => undefined, put: async () => { throw new DOMException('full', 'QuotaExceededError'); } })],
    ['keeps nothing at all', async () => { throw new DOMException('no', 'SecurityError'); }],
  ])('is still heard when the browser %s', async (_, open) => {
    const warned = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { fetch } = browser();
    expect(await fetchTimbre({ fetch, caches: { open } as unknown as CacheStorage })).toEqual(SOUND);
    expect(warned).toHaveBeenCalledOnce();
    expect(await fetchTimbre({ fetch, caches: undefined })).toEqual(SOUND);
    warned.mockRestore();
  });

  test('is the former one for whoever has only that and no connection', async () => {
    const { repo, revision, before } = MODELS.voice;
    const { caches } = browser();
    const former = Float32Array.from([0.75, 0.5]);
    await (await caches.open(MODEL_CACHE)).put(`https://huggingface.co/${repo}/resolve/${revision}/${before[0]}`, new Response(former.slice()));
    const offline = vi.fn(async () => { throw new TypeError('Failed to fetch'); });
    expect(await fetchTimbre({ caches, fetch: offline })).toEqual(former);
    expect(await fetchTimbre({ caches, fetch: async () => new Response(SOUND.slice()) }), 'until there is a connection').toEqual(SOUND);
  });

  test('says so when it did not arrive, and keeps nothing', async () => {
    const { opened, ...around } = browser(() => new Response(null, { status: 503 }));
    await expect(fetchTimbre(around)).rejects.toThrow('The voice could not be downloaded (503).');
    expect(opened.get(MODEL_CACHE)?.size).toBe(0);
  });
});
