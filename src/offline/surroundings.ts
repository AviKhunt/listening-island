/** What a copy needs from the browser. Private windows and old browsers have less to offer. */
export interface Surroundings {
  /** The address of the front page. Everything else is found from there. */
  readonly root: URL;
  readonly fetch: typeof fetch;
  readonly caches: CacheStorage | undefined;
  readonly workers: ServiceWorkerContainer | undefined;
}

/** The browser this runs in, seen from a page that finds the front page at `root`. While developing there are no finished files to keep. */
export function surroundings(root: string): Surroundings {
  return {
    root: new URL(root, location.href),
    fetch: (...request) => fetch(...request),
    caches: import.meta.env.DEV ? undefined : window.caches,
    workers: navigator.serviceWorker,
  };
}
