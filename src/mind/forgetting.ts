import { emptyBook, learn, type Book, type Memory } from './memory';
import { nameFrom } from './names';

/** What somebody would like gone. "Some" is something Mossback cannot pick out by ear. */
export type Unwanted = 'all' | 'name' | 'last' | 'some';

/** Where nobody knows any more what was said last, "that" is something planted just now, not something from another day. */
const JUST_NOW_MS = 10 * 60 * 1000;

const POLITE = /^(?:(?:ok|okay|now|so|well|oh|hey|hi|hello|mossback|please|just|actually|no|kindly|you (?:can|may|should|must|need to|have to)|(?:can|could|would) you|i(?:'d| would) like you to|i (?:want|need) you to)\s+)+/;
const ABOUT_ME = '(?: about me)?';
const PATTERNS: readonly (readonly [Unwanted, RegExp])[] = [
  ['name', /^(?:forget|delete|erase) my name\b/],
  ['some', /^forget (?:everything|anything|all|what(?:ever)?)(?: .*)? about (?!me\b)/],
  ['all', new RegExp(`^(?:forget|delete|erase|wipe|clear) (?:absolutely )?(?:everything|all|it all)(?: (?:that )?(?:you (?:know|remember)|i(?:'ve| have)? (?:said|told you)))?${ABOUT_ME}$`)],
  ['all', new RegExp(`^(?:forget|delete|erase|wipe) (?:what|whatever|all) you (?:know|remember)${ABOUT_ME}$`)],
  ['all', /^(?:forget|delete|erase|wipe|clear) (?:all )?(?:of )?(?:my|your|the|our) (?:memory|memories|data|notes)$/],
  ['all', /^forget (?:about )?me$/],
  ['last', /^forget (?:that|it|this|the last (?:one|thing|memory|bit|part)|what i(?: just|'ve just)? (?:said|told you))$/],
  ['last', /^(?:delete|erase) (?:that|the last|this) (?:memory|flower)$/],
  ['some', /^forget (?:about )?my \w+/],
];

/** Finds a plain request to forget. Questions, promises and pleas about forgetting are only talk. */
export function forgetting(text: string): Unwanted | null {
  const clauses = text.toLowerCase().replace(/’/g, "'").split(/[.!?;,\n]+|\b(?:and|but|then)\b/).map((c) => c.trim().replace(/\s+/g, ' ').replace(POLITE, '').replace(/ (?:please|now)$/, ''));
  for (const clause of clauses) {
    const found = PATTERNS.find(([, pattern]) => pattern.test(clause));
    if (found) return found[0];
  }
  return null;
}

export interface Meant {
  readonly now: number;
  /** The memory whose flower was touched just before, which is then what "that" means. */
  readonly touched?: string | null;
  /** The last thing they said, which is what "that" means otherwise. */
  readonly said?: string | null;
}

/** The book without anything that is in it because of what was said. The very same book means there was nothing. */
function withoutWhatWasSaid(said: string, book: Book): Book {
  const planted = new Set(learn(emptyBook, said, 0).fresh.map(({ id }) => id));
  const memories = book.memories.filter(({ id }) => !planted.has(id));
  const isTheirName = book.name !== null && nameFrom(said, { asked: true }) === book.name;
  return isTheirName || memories.length < book.memories.length ? { ...book, name: isTheirName ? null : book.name, memories } : book;
}

/** The book afterwards. The very same book means there was nothing to let go of. */
export function letGo(what: Unwanted, book: Book, { now, touched = null, said = null }: Meant): Book {
  if (what === 'all') return emptyBook;
  if (what === 'name') return book.name ? { ...book, name: null } : book;
  if (what === 'some') return book;
  const without = (unwanted: Memory): Book => ({ ...book, memories: book.memories.filter((m) => m !== unwanted) });
  const flower = book.memories.find((m) => m.id === touched);
  if (flower) return without(flower);
  if (said !== null) return withoutWhatWasSaid(said, book);
  const fresh = book.memories.at(-1);
  return fresh && now - fresh.at < JUST_NOW_MS ? without(fresh) : book;
}
