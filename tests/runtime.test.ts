import { env } from '@huggingface/transformers';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { canUseGpu } from '../src/shared/gpu';
import { MODELS } from '../src/shared/models';
import { tally, useOwnRuntime } from '../src/shared/runtime';

vi.mock('@huggingface/transformers', () => ({ env: { useWasmCache: true, allowLocalModels: true, remotePathTemplate: '{model}/resolve/{revision}/', backends: { onnx: { wasm: {} } } } }));

afterEach(() => vi.unstubAllGlobals());

describe('the runtime for the models', () => {
  beforeEach(() => vi.stubGlobal('self', { location: { href: 'https://mossback.test/assets/voice.worker.js' } }));

  test('is served with the page and never run from a copy, which the security policy would block', () => {
    useOwnRuntime(MODELS.hearing);
    const paths = env.backends.onnx.wasm?.wasmPaths as { readonly mjs: string; readonly wasm: string };
    expect([paths.mjs, paths.wasm].map((path) => new URL(path).origin)).toEqual(['https://mossback.test', 'https://mossback.test']);
    expect(env.useWasmCache).toBe(false);
    expect(env.allowLocalModels).toBe(false);
  });

  test('every file comes from the version that was tested, even those the library asks for by itself', () => {
    useOwnRuntime(MODELS.hearing);
    expect(env.remotePathTemplate.replace('{model}', MODELS.hearing.repo).replace('{revision}', 'main')).toBe(`${MODELS.hearing.repo}/resolve/${MODELS.hearing.revision}/`);
  });
});

describe('a download made of many files', () => {
  test('is reported as one, and never as more than was promised', () => {
    const heard: number[] = [];
    const note = tally(MODELS.instinct, (loaded, total) => heard.push(loaded / total));
    const progress = (file: string, loaded: number) => note({ status: 'progress', name: 'instinct', file, progress: 0, loaded, total: 0 });
    progress('weights', 6e6);
    note({ status: 'done', name: 'instinct', file: 'weights' });
    progress('words', 6e6);
    progress('weights', 40e6);
    expect(heard).toEqual([0.25, 0.5, 1]);
  });
});

describe('a graphics card for the language model', () => {
  const withGpu = (gpu?: unknown) => vi.stubGlobal('navigator', { gpu });
  const cardWith = (...features: string[]) => ({ requestAdapter: async () => ({ features: new Set(features) }) });

  test('has to understand half precision', async () => {
    withGpu(cardWith('shader-f16', 'timestamp-query'));
    expect(await canUseGpu()).toBe(true);
    withGpu(cardWith('timestamp-query'));
    expect(await canUseGpu()).toBe(false);
  });

  test('may be missing, or refuse', async () => {
    withGpu();
    expect(await canUseGpu()).toBe(false);
    withGpu({ requestAdapter: async () => null });
    expect(await canUseGpu()).toBe(false);
    withGpu({ requestAdapter: () => Promise.reject(new Error('The card was lost.')) });
    expect(await canUseGpu()).toBe(false);
  });
});
