import { env, type ProgressInfo } from '@huggingface/transformers';
import factory from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.mjs?url';
import binary from 'onnxruntime-web/ort-wasm-simd-threaded.asyncify.wasm?url';
import type { ModelInfo } from './models';

const BYTES_PER_MEGABYTE = 1e6;

/** The runtime is served with the page, so the only other place anything comes from is the model library. A worker looks after one model. */
export function useOwnRuntime({ revision }: ModelInfo): void {
  const { wasm } = env.backends.onnx;
  if (wasm) wasm.wasmPaths = { mjs: new URL(factory, self.location.href).href, wasm: new URL(binary, self.location.href).href };
  // Its own cache would run the code from a copy in memory, which the site's security policy does not allow.
  env.useWasmCache = false;
  env.allowLocalModels = false;
  // The library asks for a few small files without saying which version it wants.
  env.remotePathTemplate = `{model}/resolve/${revision}/`;
}

/** Adds up many small downloads into one figure that only ever grows. */
export function tally({ megabytes }: ModelInfo, report: (loaded: number, total: number) => void): (info: ProgressInfo) => void {
  const expected = megabytes * BYTES_PER_MEGABYTE;
  const files = new Map<string, number>();
  return (info) => {
    if (info.status !== 'progress') return;
    files.set(info.file, info.loaded);
    const loaded = [...files.values()].reduce((a, b) => a + b, 0);
    report(Math.min(loaded, expected), expected);
  };
}
