/** Whether a kept copy answers at once, or only when the site itself does not. */
export type Way = 'kept' | 'fresh';

export interface Sources {
  readonly cache: Pick<Cache, 'match'>;
  readonly fetch: typeof fetch;
}

/** On a bad connection a page that is already here is better than one that may never come. */
const PATIENCE_MS = 4000;
const BROKEN = 500;
const LOOSELY: CacheQueryOptions = { ignoreSearch: true, ignoreVary: true };

/**
 * How to answer a request, or null to stay out of it. Films are streamed in pieces, and other sites look after themselves.
 * Whoever wants nothing that was kept is filling the copy, which must never be filled from itself.
 */
export function wayFor({ method, url, headers, cache }: Pick<Request, 'method' | 'url' | 'headers' | 'cache'>, root: string): Way | null {
  if (method !== 'GET' || !url.startsWith(root) || headers.has('range') || cache === 'no-store') return null;
  return url.startsWith(`${root}assets/`) ? 'kept' : 'fresh';
}

export async function answer(request: Request, way: Way, { cache, fetch }: Sources): Promise<Response> {
  const kept = await cache.match(request, LOOSELY);
  if (!kept) return fetch(request);
  if (way === 'kept') return kept;
  const newest = fetch(request).then((response) => (response.status >= BROKEN ? kept : response)).catch(() => kept);
  const tired = new Promise<Response>((resolve) => setTimeout(() => resolve(kept), PATIENCE_MS));
  return Promise.race([newest, tired]);
}
