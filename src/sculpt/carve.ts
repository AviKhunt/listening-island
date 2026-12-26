import type { HeadParts } from '../creature/head';
import type { Sculpture } from './mesher';

export interface Carvings {
  readonly head: HeadParts;
  readonly whale: Sculpture;
}

/** Sculpts every solid creature in a background thread. */
export function carve(cell: number): Promise<Carvings> {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (event: MessageEvent<Carvings>) => {
      worker.terminate();
      resolve(event.data);
    };
    worker.onerror = (event) => {
      worker.terminate();
      reject(new Error(`Sculpting failed: ${event.message}`));
    };
    worker.postMessage(cell);
  });
}
