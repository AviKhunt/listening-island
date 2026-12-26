import { afterEach, describe, expect, test, vi } from 'vitest';
import { browserShelf } from '../src/app/keeping';

describe('somewhere to keep things', () => {
  afterEach(() => vi.unstubAllGlobals());

  test('is the browser’s own storage when it allows that', () => {
    const [visits, tab] = [new Map([['name', 'kept between visits']]), new Map([['name', 'kept in this tab']])];
    const shelfOf = (kept: Map<string, string>) => ({ getItem: (key: string) => kept.get(key) ?? null });
    vi.stubGlobal('window', { localStorage: shelfOf(visits), sessionStorage: shelfOf(tab) });
    expect(browserShelf().getItem('name')).toBe('kept between visits');
    expect(browserShelf('sessionStorage').getItem('name')).toBe('kept in this tab');
  });

  test('lasts as long as the page is open when it does not', () => {
    vi.stubGlobal('window', {
      get localStorage() {
        throw new Error('The operation is insecure.');
      },
    });
    const shelf = browserShelf();
    shelf.setItem('name', 'Maya');
    expect(shelf.getItem('name')).toBe('Maya');
    shelf.removeItem('name');
    expect(shelf.getItem('name')).toBeNull();
  });
});
