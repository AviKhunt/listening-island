import graph from './flow-unpacked.onnx?url';

/**
 * The larger half of the voice is downloaded in four-bit numbers, and a processor is slow at those. This is the same
 * graph with a few steps in front that turn them into full numbers once, while it is loaded. It then makes speech
 * more than twice as fast from the same download. `tools/unpack-voice.py` writes it.
 *
 * The library keeps it under this name, beside the rest of the model.
 * The build puts a mark into the name that changes with the file, so nobody is left with an old copy of it.
 */
export const UNPACKED = graph.slice(graph.lastIndexOf('/') + 1, graph.lastIndexOf('.onnx'));

/** Gigabytes with which a device stays with the packed numbers. The full ones take about 190 MB more memory. */
const TOO_LITTLE = 2;
/** These do not say how much they have, and close a page that takes too much. */
const KEEPS_QUIET = /iPhone|iPad|iPod/;

export const hasRoom = (device: { readonly userAgent: string }): boolean =>
  'deviceMemory' in device ? Number(device.deviceMemory) > TOO_LITTLE : !KEEPS_QUIET.test(device.userAgent);

type Fetch = (address: string | URL, init?: RequestInit) => Promise<Response>;

/** The library expects every file of a model in one place. This one comes with the page. */
export const withUnpacked = (fetch: Fetch, page: string): Fetch => (address, init) =>
  fetch(String(address).endsWith(`/${UNPACKED}.onnx`) ? new URL(graph, page) : address, init);
