/** Something that was said more often than it was needed. */
export interface Habit {
  readonly words: string;
  readonly count: number;
}

interface Filler {
  readonly words: string;
  /** How often it may be there before it is worth a word. */
  readonly worth: number;
  readonly way: RegExp;
  /** What stands before it when it means something after all, and what comes after it. Older browsers cannot look behind, so both are looked at apart. */
  readonly unlessAfter?: RegExp;
  readonly unlessBefore?: RegExp;
}

const POINTS_AT_SOMETHING = /\b(?:what|this|that|some|any|every|each|the|a|same|different|one|my|new|certain) $/;

const FILLERS: readonly Filler[] = [
  { words: 'um', worth: 2, way: /\b(?:u+m+|u+h+|e+r+m*)\b/g },
  { words: 'you know', worth: 2, way: /\byou know\b/g, unlessAfter: /\b(?:do|did|if|as|that|would|let|until|when|what|before|because) $/, unlessBefore: /^ (?:how|what|why|where|who|when|that|if|the|my|your|about)\b/ },
  { words: 'I mean', worth: 2, way: /\bi mean\b/g, unlessAfter: /\bwhat $/ },
  { words: 'kind of', worth: 2, way: /\bkind of\b/g, unlessAfter: POINTS_AT_SOMETHING },
  { words: 'sort of', worth: 2, way: /\bsort of\b/g, unlessAfter: POINTS_AT_SOMETHING },
  // Only in front of a comma. Anywhere else it may well mean something.
  { words: 'like', worth: 2, way: /\blike\b/g, unlessBefore: /^[^,]|^$/ },
  { words: 'basically', worth: 2, way: /\bbasically\b/g },
  { words: 'actually', worth: 3, way: /\bactually\b/g },
  { words: 'literally', worth: 2, way: /\bliterally\b/g },
  { words: 'honestly', worth: 2, way: /\bhonestly\b/g },
  { words: 'obviously', worth: 2, way: /\bobviously\b/g },
  { words: 'just', worth: 4, way: /\bjust\b/g },
  { words: 'really', worth: 4, way: /\breally\b/g },
  { words: 'very', worth: 4, way: /\bvery\b/g },
  { words: 'a lot', worth: 4, way: /\ba lot\b/g },
];
const MOST = 3;

interface Spot {
  readonly from: number;
  readonly to: number;
}

/** Keeps its length, so that a place in one is the same place in the other. */
const plain = (text: string): string => text.replace(/[A-Z]/g, (letter) => letter.toLowerCase()).replace(/\s/g, ' ');

function spotsOf({ way, unlessAfter, unlessBefore }: Filler, text: string): readonly Spot[] {
  return [...text.matchAll(way)]
    .map((match) => ({ from: match.index, to: match.index + match[0].length }))
    .filter(({ from, to }) => !unlessAfter?.test(text.slice(0, from)) && !unlessBefore?.test(text.slice(to)));
}

/** What somebody leans on most, if anything. */
export function habitsIn(text: string): readonly Habit[] {
  const said = plain(text);
  return FILLERS.map((filler) => ({ ...filler, count: spotsOf(filler, said).length }))
    .filter(({ count, worth }) => count >= worth)
    .sort((a, b) => b.count / b.worth - a.count / a.worth)
    .slice(0, MOST)
    .map(({ words, count }) => ({ words, count }));
}

/** The same text in pieces, with every place where one of these habits shows. */
export function showing(text: string, habits: readonly Habit[]): readonly { readonly text: string; readonly isHabit: boolean }[] {
  const said = plain(text);
  const spots = FILLERS.filter(({ words }) => habits.some((habit) => habit.words === words))
    .flatMap((filler) => spotsOf(filler, said))
    .sort((a, b) => a.from - b.from);
  const ends = [0, ...spots.map(({ to }) => to)];
  const pieces = spots.flatMap(({ from, to }, i) => [{ text: text.slice(ends[i], from), isHabit: false }, { text: text.slice(from, to), isHabit: true }]);
  return [...pieces, { text: text.slice(ends[ends.length - 1]), isHabit: false }].filter((piece) => piece.text !== '');
}
