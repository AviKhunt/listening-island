import { answer, wayFor } from './answer';
import { CUPBOARD } from './cupboard';

declare const self: ServiceWorkerGlobalScope;

// Only installed for somebody who asked for a copy, so it may start at once.
self.addEventListener('install', () => void self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (event) => {
  const way = wayFor(event.request, self.registration.scope);
  if (way) event.respondWith(self.caches.open(CUPBOARD).then((cache) => answer(event.request, way, { cache, fetch: (request) => fetch(request) })));
});
