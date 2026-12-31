import type { Span } from '../voice/ears';
import { habitsIn, type Habit } from './habits';

/** Something that was said in one go, between two silences. Typed words were never spoken, so they have no time. */
export interface Piece {
  readonly text: string;
  readonly spoken: Span | null;
}

export interface Report {
  readonly words: number;
  /** From the first sound to the last. Null when some of it was typed. */
  readonly seconds: number | null;
  /** Words a minute, with every pause in between. Null when there was too little to tell. */
  readonly pace: number | null;
  /** The longest silence in the middle of it, in seconds. */
  readonly silence: number;
  readonly habits: readonly Habit[];
}

/** A silence shorter than this is only a breath. */
export const A_PAUSE = 1.5;
/** With less than this, a pace says more about chance than about the speaker. */
const [ENOUGH_WORDS, ENOUGH_SECONDS] = [20, 8];

export const wordsIn = (text: string): number => text.match(/[\p{L}\p{N}]+(?:['’.-][\p{L}\p{N}]+)*/gu)?.length ?? 0;

/** The silence before every piece, in seconds. */
export const silencesIn = (pieces: readonly Piece[]): readonly number[] =>
  pieces.map(({ spoken }, i) => {
    const before = i > 0 ? pieces[i - 1].spoken : null;
    return spoken && before ? Math.max(0, spoken.from - before.to) : 0;
  });

export function measure(pieces: readonly Piece[]): Report {
  const text = pieces.map((piece) => piece.text).join(' ');
  const words = wordsIn(text);
  const spans = pieces.flatMap(({ spoken }) => (spoken ? [spoken] : []));
  const wasSpoken = spans.length > 0 && spans.length === pieces.length;
  const seconds = wasSpoken ? Math.max(0, spans[spans.length - 1].to - spans[0].from) : null;
  const isEnough = seconds !== null && seconds >= ENOUGH_SECONDS && words >= ENOUGH_WORDS;
  return { words, seconds, pace: isEnough ? Math.round((words / seconds) * 60) : null, silence: Math.max(0, ...silencesIn(pieces)), habits: habitsIn(text) };
}
