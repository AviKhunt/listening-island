import type { Shelf } from './memory';
import type { Message } from './persona';
import { isSore } from './sore';

/** Something that was said. A few lines only turn out to hurt once they are understood, and are marked then. */
export interface Line extends Message {
  readonly sore?: boolean;
  /** Counts up with everything that is said. Whatever comes from another visit or another tab has none. */
  readonly turn?: number;
}

export const DIARY_KEY = 'mossback.talk';
/** Enough to read a whole visit again. */
export const MOST_LINES = 60;
/** Longer than anything either of them ever says. */
const LONGEST_LINE = 4000;

const hurts = ({ content, sore }: Line): boolean => sore === true || isSore(content);

/** Pain, loss and danger are listened to, but not written down, and neither is the answer to them. */
const fitToKeep = (history: readonly Line[]): readonly Line[] =>
  history.filter((line, i) => {
    const before = history[i - 1];
    const answers = line.role === 'assistant' && before?.role === 'user';
    return !hurts(line) && !(answers && hurts(before));
  });

/** As much of a conversation as is kept. It never begins with the answer to something that was cut off. */
export function lastPart(history: readonly Line[]): readonly Line[] {
  if (history.length <= MOST_LINES) return history;
  const part = history.slice(-MOST_LINES);
  return part.slice(Math.max(0, part.findIndex(({ role }) => role === 'user')));
}

function isLine(value: unknown): value is Message {
  if (typeof value !== 'object' || value === null) return false;
  const { role, content } = value as Record<string, unknown>;
  return (role === 'user' || role === 'assistant') && typeof content === 'string' && content.length > 0 && content.length <= LONGEST_LINE;
}

/** What was said on earlier visits. Damaged or blocked storage means there is nothing, never a broken page. */
export function loadDiary(shelf: Shelf): readonly Message[] {
  try {
    const saved: unknown = JSON.parse(shelf.getItem(DIARY_KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter(isLine).slice(-MOST_LINES).map(({ role, content }) => ({ role, content })) : [];
  } catch {
    return [];
  }
}

function attempt(change: () => void): void {
  try {
    change();
  } catch (error) {
    console.warn('This browser would not change what it keeps of the conversation.', error);
  }
}

/** Keeps the last part of a conversation in this browser. When none of it may be written down, whatever is there already stays. */
export function saveDiary(shelf: Shelf, history: readonly Line[]): void {
  const lines = lastPart(fitToKeep(history)).map(({ role, content }) => ({ role, content }));
  if (lines.length > 0) attempt(() => shelf.setItem(DIARY_KEY, JSON.stringify(lines)));
}

/** Lets go of all of it but `rest`. The place is emptied first, which is how other tabs tell this from an ordinary change. */
export function forgetDiary(shelf: Shelf, rest: readonly Line[] = []): void {
  attempt(() => shelf.removeItem(DIARY_KEY));
  saveDiary(shelf, rest);
}

/** What another tab did to the conversation, if it did anything to it. No key means that all of the storage was thrown away. */
export function changedElsewhere({ key, newValue }: Pick<StorageEvent, 'key' | 'newValue'>): 'forgotten' | 'continued' | null {
  if (key !== null && key !== DIARY_KEY) return null;
  return newValue === null ? 'forgotten' : 'continued';
}
