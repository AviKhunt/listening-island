export interface FakeCaches {
  readonly caches: CacheStorage;
  /** The addresses in a cache, in alphabetical order, or null when there is no such cache. */
  readonly addressesIn: (name: string) => readonly string[] | null;
}

/** Keeps files the way a browser does. `root` is where relative addresses begin. */
export function fakeCaches(root = 'https://mossback.example/'): FakeCaches {
  const shelves = new Map<string, Map<string, Response>>();
  const plain = (request: RequestInfo | URL): string => new URL(typeof request === 'object' && 'url' in request ? request.url : request, root).href.replace(/\?.*$/, '');
  const open = (name: string): Cache => {
    const kept = shelves.get(name) ?? new Map<string, Response>();
    shelves.set(name, kept);
    return {
      match: async (request: RequestInfo | URL) => kept.get(plain(request))?.clone(),
      put: async (request: RequestInfo | URL, response: Response) => void kept.set(plain(request), new Response(await response.arrayBuffer(), response)),
      keys: async () => [...kept.keys()].map((url) => new Request(url)),
      delete: async (request: RequestInfo | URL) => kept.delete(plain(request)),
    } as unknown as Cache;
  };
  const caches = {
    open: async (name: string) => open(name),
    has: async (name: string) => shelves.has(name),
    keys: async () => [...shelves.keys()],
    delete: async (name: string) => shelves.delete(name),
    match: async (request: RequestInfo | URL, { cacheName = '' }: MultiCacheQueryOptions = {}) => (shelves.has(cacheName) ? open(cacheName).match(request) : undefined),
  } as unknown as CacheStorage;
  return { caches, addressesIn: (name) => (shelves.has(name) ? [...(shelves.get(name)?.keys() ?? [])].sort() : null) };
}
