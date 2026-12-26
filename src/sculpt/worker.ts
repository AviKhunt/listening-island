import { carveHead } from '../creature/sculptor';
import { carveWhale } from '../wonders/whale';
import type { Carvings } from './carve';

/** Sculpting takes about a second, so it happens away from the page. */
self.onmessage = (event: MessageEvent<number>) => {
  const head = carveHead(event.data);
  const carvings: Carvings = { head, whale: carveWhale() };
  const buffers = [head.upper, head.jaw, carvings.whale].flatMap((s) => [s.position.buffer, s.normal.buffer, s.ao.buffer, s.index.buffer]);
  self.postMessage(carvings, { transfer: buffers });
};
