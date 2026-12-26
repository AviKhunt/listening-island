import type { Shelf } from '../mind/memory';

/** Somewhere to keep things between visits, or only while the tab is open. A browser that refuses to store anything still gets a working page. */
export function browserShelf(area: 'localStorage' | 'sessionStorage' = 'localStorage'): Shelf {
  try {
    const shelf = window[area];
    shelf.getItem('mossback.test');
    return shelf;
  } catch {
    const kept = new Map<string, string>();
    return { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => void kept.set(key, value), removeItem: (key) => void kept.delete(key) };
  }
}
