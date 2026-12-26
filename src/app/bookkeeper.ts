import { BOOK_KEY, loadBook, saveBook, type Book, type Shelf } from '../mind/memory';

export interface BookEvents {
  /** There is something new to show. */
  changed(book: Book): void;
  /** Another tab let go of something, which should not linger here. */
  forgotten(): void;
  /** This browser does not keep anything. */
  refused(): void;
}

const hasLost = (before: Book, after: Book): boolean =>
  (before.name !== null && before.name !== after.name) || before.memories.some((m) => !after.memories.some((n) => n.id === m.id));

/** Looks after the one book about a visitor, which every open tab shares. */
export class Bookkeeper {
  private current: Book;
  private refused = false;

  constructor(private readonly shelf: Shelf, private readonly events: BookEvents) {
    this.current = loadBook(shelf);
  }

  get book(): Book {
    return this.current;
  }

  keep(book: Book): void {
    this.current = book;
    if (!saveBook(this.shelf, book) && !this.refused) {
      this.refused = true;
      this.events.refused();
    }
    this.events.changed(book);
  }

  /** Another tab wrote to storage. `key` is what changed there, or null when all of it was thrown away. */
  reread(key: string | null): void {
    if (key !== null && key !== BOOK_KEY) return;
    const before = this.current;
    this.current = loadBook(this.shelf);
    if (hasLost(before, this.current)) this.events.forgotten();
    this.events.changed(this.current);
  }
}
