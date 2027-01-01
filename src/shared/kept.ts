import { MODEL_CACHE, MODELS, type ModelInfo, type ModelName } from './models';

export type IsKept = (name: ModelName) => Promise<boolean>;

const BYTES_PER_MEGABYTE = 1e6;
/** What a visitor is told is rounded up, and includes a few small files that are not counted here. */
const ENOUGH = 0.9;

/** Opens a cache only if it is there already, because opening one makes it. */
async function openIfThere(name: string, caches: CacheStorage | undefined): Promise<Cache | null> {
  return caches && (await caches.has(name)) ? caches.open(name) : null;
}

/** Whether there is anything at all in a cache. */
export async function isFilled(name: string, caches: CacheStorage | undefined): Promise<boolean> {
  try {
    const cache = await openIfThere(name, caches);
    return cache !== null && (await cache.keys()).length > 0;
  } catch (error) {
    console.warn(`This browser will not say whether it keeps "${name}".`, error);
    return false;
  }
}

/**
 * Whether a model is really in this browser, down to its last large file. The library that fetches it carries on without
 * a word when there is no room to keep something, and a browser may throw it away at any time.
 */
export async function isKept(name: ModelName, caches: CacheStorage | undefined = globalThis.caches): Promise<boolean> {
  const { repo, revision, megabytes, apart = [], before = [] }: ModelInfo = MODELS[name];
  try {
    const cache = await openIfThere(MODEL_CACHE, caches);
    if (!cache) return false;
    const files = (await cache.keys()).filter(({ url }) => url.includes(`/${repo}/resolve/${revision}/`));
    const isHere = (file: string): boolean => files.some(({ url }) => url.endsWith(`/${file}`));
    if (!apart.every(isHere) && !before.some(isHere)) return false;
    const weights = files.filter(({ url }) => url.includes('.onnx'));
    const sizes = await Promise.all(weights.map(async (address) => bytesOf(await cache.match(address))));
    return sizes.reduce((sum, bytes) => sum + bytes, 0) >= megabytes * BYTES_PER_MEGABYTE * ENOUGH;
  } catch (error) {
    console.warn(`This browser will not say whether it keeps "${name}".`, error);
    return false;
  }
}

/** A file that does not say how large it is counts as all of it, because a browser only ever keeps whole files. */
function bytesOf(file: Response | undefined): number {
  if (!file) return 0;
  const said = file.headers.get('content-length');
  return said === null ? Infinity : Number(said);
}
