import { afterEach, describe, expect, test, vi } from 'vitest';
import { isKept } from '../src/shared/kept';
import { MODEL_CACHE, MODELS } from '../src/shared/models';
import { fakeCaches } from './fake-caches';

const { repo, revision } = MODELS.hearing;
const address = (file: string, version: string = revision): string => `https://huggingface.co/${repo}/resolve/${version}/${file}`;
const [ENCODER, DECODER] = [20_513_063, 42_498_870];

/** The files say how large they are. Their contents do not matter here. */
async function browserWith(files: Readonly<Record<string, number | null>>): Promise<CacheStorage> {
  const { caches } = fakeCaches();
  const cache = await caches.open(MODEL_CACHE);
  for (const [url, bytes] of Object.entries(files)) await cache.put(url, new Response('x', bytes === null ? {} : { headers: { 'content-length': String(bytes) } }));
  return caches;
}

afterEach(() => void vi.restoreAllMocks());

describe('whether a model is still in this browser', () => {
  test('it is, once all of its weights are', async () => {
    const caches = await browserWith({ [address('onnx/encoder_model_quantized.onnx')]: ENCODER, [address('onnx/decoder_model_merged_quantized.onnx')]: DECODER, [address('tokenizer.json')]: 3_761_754 });
    expect(await isKept('hearing', caches)).toBe(true);
    expect(await isKept('voice', caches), 'another model').toBe(false);
  });

  test('it is not while a large part is missing, because there was no room for it', async () => {
    expect(await isKept('hearing', await browserWith({ [address('onnx/encoder_model_quantized.onnx')]: ENCODER, [address('tokenizer.json')]: 3_761_754 }))).toBe(false);
  });

  test('the voice also needs the one file that the library does not know', async () => {
    const { repo: from, revision: version, apart: [timbre] } = MODELS.voice;
    const at = (file: string): string => `https://huggingface.co/${from}/resolve/${version}/${file}`;
    const weights = { [at('onnx/flow_lm_q4f16.onnx_data')]: 27_000_000, [at('onnx/mimi_decoder_q4f16.onnx_data')]: 13_700_000 };
    expect(await isKept('voice', await browserWith(weights))).toBe(false);
    expect(await isKept('voice', await browserWith({ ...weights, [at(timbre)]: 256_000 }))).toBe(true);
  });

  test('whoever has an earlier voice of the same model is not asked to download it all again', async () => {
    const { repo: from, revision: version, before } = MODELS.voice;
    const at = (file: string): string => `https://huggingface.co/${from}/resolve/${version}/${file}`;
    const weights = { [at('onnx/flow_lm_q4f16.onnx_data')]: 27_000_000, [at('onnx/mimi_decoder_q4f16.onnx_data')]: 13_700_000 };
    expect(await isKept('voice', await browserWith({ ...weights, [at(before[0])]: 256_000 }))).toBe(true);
  });

  test('an older version of it does not count', async () => {
    expect(await isKept('hearing', await browserWith({ [address('onnx/encoder_model_quantized.onnx', 'main')]: ENCODER, [address('onnx/decoder_model_merged_quantized.onnx', 'main')]: DECODER }))).toBe(false);
  });

  test('a file that does not say how large it is counts, because only whole files are ever kept', async () => {
    expect(await isKept('hearing', await browserWith({ [address('onnx/decoder_model_merged_quantized.onnx')]: null }))).toBe(true);
  });

  test('nothing is made up when nothing was ever downloaded', async () => {
    const { caches, addressesIn } = fakeCaches();
    expect(await isKept('hearing', caches)).toBe(false);
    expect(addressesIn(MODEL_CACHE), 'and no empty place is left behind').toBeNull();
  });

  test('a browser that keeps nothing, or will not say, has nothing', async () => {
    expect(await isKept('hearing', undefined)).toBe(false);
    const warned = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const closed = { has: async () => { throw new DOMException('no', 'SecurityError'); } } as unknown as CacheStorage;
    expect(await isKept('hearing', closed)).toBe(false);
    expect(warned).toHaveBeenCalledOnce();
  });
});
