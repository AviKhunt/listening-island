import { needsCare } from './care';
import { isName, nameFrom } from './names';
import { isSore } from './sore';

/** What Mossback remembers about a visitor. It lives in their browser and is never sent anywhere. */
export const MEMORY_KINDS = ['home', 'love', 'work', 'companion', 'event', 'hope', 'told'] as const;
export type MemoryKind = (typeof MEMORY_KINDS)[number];

export interface Memory {
  readonly id: string;
  readonly kind: MemoryKind;
  /** Turned towards the visitor: "you love thunderstorms". */
  readonly text: string;
  readonly at: number;
}

export interface Book {
  readonly version: 1;
  readonly name: string | null;
  readonly visits: number;
  readonly lastVisit: number | null;
  readonly memories: readonly Memory[];
}

export type Shelf = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export const MAX_MEMORIES = 40;
const MAX_TEXT = 90;
export const BOOK_KEY = 'mossback.book';

export const emptyBook: Book = { version: 1, name: null, visits: 0, lastVisit: null, memories: [] };

const TURNED: Readonly<Record<string, string>> = {
  "i'm": "you're", 'i am': 'you are', "i've": "you've", "i'd": "you'd", "i'll": "you'll", 'i was': 'you were', i: 'you', me: 'you', my: 'your', mine: 'yours', myself: 'yourself',
};

/** "I love my cat" becomes "you love your cat". */
export const asYou = (text: string): string =>
  text.replace(/’/g, "'").replace(/\b(?:i'm|i am|i've|i'd|i'll|i was|i|me|my|mine|myself)\b/gi, (word) => TURNED[word.toLowerCase()] ?? word);

const VAGUE = /^(?:you|it|that|this|them|him|her|these|those|to|the way|how|when|what|your|being here|here)\b/i;
const KEEPERS: readonly (readonly [MemoryKind, RegExp])[] = [
  ['home', /^i(?:'m| am) from \S.*|^i (?:live|grew up|was born) (?:in|on|near|by) \S.*/i],
  ['love', /^i (?:really |also |just |do |still |kind of )*(?:love|like|adore|enjoy|hate|miss) (.+)/i],
  ['love', /^my favou?rite .+ (?:is|are) .+/i],
  ['work', /^i (?:work|study|teach) \S.*|^i(?:'m| am) an? (?!bit|little|lot|mess)\S+(?: \S+){0,5}$/i],
  ['companion', /^(?:i have|i've got) (?:an?|two|three|four|\d+) \S.*|^my (?!name|god)\S+(?: \S+)?(?:'s name is| is| are| has) \S.*/i],
  ['event', /^i(?:'ve| have)?(?: just| finally| recently)* (?:failed|passed|lost|won|finished|started|quit|moved|graduated|married|met|learned|got (?:the|a|an|into|my|married|engaged|promoted|fired|hired)) ?\S.*/i],
  ['hope', /^i(?:'d| would)? (?:want|hope|dream|wish|plan|love|like) (?:of |to )(?:be|become|learn|build|travel|write|make|being|becoming|find|visit|live) \S.*/i],
];
const REMEMBER = /^(?:please )?remember (?:that )?(.+)/i;
/** What people "have", or say about "my" something, only in passing. */
const PASSING = /^(?:i have|i've got) (?:an?|two|three|four|\d+) (?:\w+ )?(?:question|problem|issue|idea|feeling|doubt|suggestion|request|meeting|call|appointment|deadline|exam|test|interview|bug|lot|few|bit|couple|point|plan|minute|hour|day|week|month|second|moment|headset|cold|secret|favou?r|choice|theory)s?\b|^my (?:question|problem|point|answer|guess|idea|mistake|bad|turn|head|back|stomach|heart|phone|battery|internet|wi-?fi|connection|screen|computer|laptop|microphone|mic|headset|voice|sound)\b/i;

const idOf = (text: string): string => {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0).toString(36);
};

/** Pain and loss are listened to, but never planted. Nobody wants to be met by them in a meadow. */
function memoryIn(sentence: string, at: number): Memory | null {
  if (isSore(sentence) || PASSING.test(sentence)) return null;
  const keep = (kind: MemoryKind, words: string): Memory => {
    const text = asYou(words).replace(/^You\b/, 'you').slice(0, MAX_TEXT).trim();
    return { id: idOf(text.toLowerCase()), kind, text, at };
  };
  const asked = sentence.match(REMEMBER);
  if (asked && !VAGUE.test(asked[1]) && !/^me\b/i.test(asked[1])) return keep('told', asked[1]);
  for (const [kind, pattern] of KEEPERS) {
    const found = sentence.match(pattern);
    if (!found || (found[1] && VAGUE.test(found[1]))) continue;
    return keep(kind, sentence);
  }
  return null;
}

export interface Learned {
  readonly book: Book;
  readonly fresh: readonly Memory[];
  /** Whether any of it had been told before. */
  readonly toldBefore: boolean;
}

/** Keeps whatever is worth remembering in something the visitor said. */
export function learn(book: Book, text: string, at: number): Learned {
  if (text.includes('?') || needsCare(text)) return { book, fresh: [], toldBefore: false };
  const known = new Set(book.memories.map((m) => m.id));
  const told = text
    .replace(/’/g, "'")
    .split(/[.!\n;]+|,? (?:and|but) (?=i\b|my\b)|, (?=i\b|my\b)/i)
    .map((s) => memoryIn(s.trim(), at))
    .filter((m) => m !== null);
  const fresh = told.filter((m) => !known.has(m.id));
  const name = nameFrom(text, { known: book.name }) ?? book.name;
  return { book: { ...book, name, memories: [...book.memories, ...fresh].slice(-MAX_MEMORIES) }, fresh, toldBefore: fresh.length < told.length };
}

export const arrive = (book: Book, now: number): Book => ({ ...book, visits: book.visits + 1, lastVisit: now });

const isText = (value: unknown, most: number): value is string => typeof value === 'string' && value.length > 0 && value.length <= most;

function isMemory(value: unknown): value is Memory {
  if (typeof value !== 'object' || value === null) return false;
  const m = value as Record<string, unknown>;
  return isText(m.id, 20) && isText(m.text, MAX_TEXT) && Number.isFinite(m.at) && MEMORY_KINDS.includes(m.kind as MemoryKind);
}

function isBook(value: unknown): value is Book {
  if (typeof value !== 'object' || value === null) return false;
  const b = value as Record<string, unknown>;
  const name = b.name === null || isName(b.name);
  const last = b.lastVisit === null || Number.isFinite(b.lastVisit);
  return b.version === 1 && name && last && Number.isFinite(b.visits) && Array.isArray(b.memories) && b.memories.length <= MAX_MEMORIES && b.memories.every(isMemory);
}

/** Damaged or blocked storage means a fresh start, never a broken page. */
export function loadBook(shelf: Shelf): Book {
  try {
    const saved: unknown = JSON.parse(shelf.getItem(BOOK_KEY) ?? 'null');
    return isBook(saved) ? saved : emptyBook;
  } catch {
    return emptyBook;
  }
}

/** Returns false when the browser would not keep it, so the page can say so. An empty book leaves nothing behind. */
export function saveBook(shelf: Shelf, book: Book): boolean {
  try {
    if (book === emptyBook) shelf.removeItem(BOOK_KEY);
    else shelf.setItem(BOOK_KEY, JSON.stringify(book));
    return true;
  } catch {
    return false;
  }
}
