import { describe, expect, test, vi } from 'vitest';
import { Bookkeeper } from '../src/app/bookkeeper';
import { BOOK_KEY, emptyBook, learn, type Shelf } from '../src/mind/memory';

const NOW = 1_700_000_000_000;

/** One browser, in which any number of tabs can be open. */
const browser = () => {
  const kept = new Map<string, string>();
  const shelf: Shelf = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, v), removeItem: (k) => void kept.delete(k) };
  const tab = () => {
    const events = { changed: vi.fn(), forgotten: vi.fn(), refused: vi.fn() };
    return { events, books: new Bookkeeper(shelf, events) };
  };
  return { kept, shelf, tab };
};
const met = learn({ ...emptyBook, name: 'Avi', visits: 1 }, 'I love rain', NOW).book;

describe('the book about a visitor', () => {
  test('is kept, shown, and there again next time', () => {
    const { tab } = browser();
    const { books, events } = tab();
    books.keep(met);
    expect(events.changed).toHaveBeenLastCalledWith(met);
    expect(tab().books.book).toEqual(met);
  });

  test('says once, and only once, that a browser keeps nothing', () => {
    const { shelf } = browser();
    const events = { changed: vi.fn(), forgotten: vi.fn(), refused: vi.fn() };
    const full = { ...shelf, setItem: () => { throw new Error('QuotaExceededError'); } };
    const books = new Bookkeeper(full, events);
    books.keep(met);
    books.keep({ ...met, visits: 2 });
    expect(events.refused).toHaveBeenCalledTimes(1);
    expect(books.book.visits).toBe(2);
  });
});

describe('two tabs, one book', () => {
  test('what one tab learns, the other knows', () => {
    const { tab } = browser();
    const [here, there] = [tab(), tab()];
    there.books.keep(met);
    here.books.reread(BOOK_KEY);
    expect(here.books.book).toEqual(met);
    expect(here.events.changed).toHaveBeenLastCalledWith(met);
    expect(here.events.forgotten).not.toHaveBeenCalled();
  });

  test.each([['everything', emptyBook], ['a name', { ...met, name: null }], ['one memory', { ...met, memories: [] }]])('what one tab forgets, the other lets go of too: %s', (_, left) => {
    const { kept, tab } = browser();
    const here = tab();
    here.books.keep(met);
    const there = tab();
    there.books.keep(left);
    here.books.reread(BOOK_KEY);
    expect(here.events.forgotten).toHaveBeenCalledTimes(1);
    expect(here.books.book).toEqual(left);
    expect(kept.has(BOOK_KEY)).toBe(left !== emptyBook);
  });

  test('clearing the browser clears the book, and other things that are kept are left alone', () => {
    const { kept, tab } = browser();
    const { books, events } = tab();
    books.keep(met);
    events.changed.mockClear();
    books.reread('mossback.settings');
    expect(events.changed).not.toHaveBeenCalled();
    kept.clear();
    books.reread(null);
    expect(books.book).toBe(emptyBook);
  });
});
