import { A_PAUSE, type Report } from './measure';
import type { PracticeKind } from './questions';

/** Words a minute that are easy to follow. Most talks and audiobooks are somewhere in between. */
export const EASY_PACE = { slowest: 110, quickest: 170 } as const;
/** Seconds that an answer in an interview may take before somebody looks at the clock, or before they have heard enough. */
const [SHORT_ANSWER, LONG_ANSWER] = [25, 150];
const FEW_WORDS = 45;
const LONG_SILENCE = 5;
const TIMES: readonly string[] = ['never', 'once', 'twice', 'three times', 'four times', 'five times', 'six times', 'seven times', 'eight times', 'nine times'];

const times = (count: number): string => TIMES[count] ?? `${count} times`;
const plural = (count: number, word: string): string => `${count} ${word}${count === 1 ? '' : 's'}`;

/** A length of time, the way somebody would say it. */
export function duration(seconds: number): string {
  const all = Math.round(seconds);
  const [minutes, rest] = [Math.floor(all / 60), all % 60];
  if (minutes === 0) return plural(rest, 'second');
  return rest === 0 ? plural(minutes, 'minute') : `${plural(minutes, 'minute')} and ${plural(rest, 'second')}`;
}

/** What was measured, in one sentence. */
function finding({ words, seconds, pace }: Report): string {
  if (seconds === null) return `You wrote ${plural(words, 'word')}.`;
  if (pace === null) return `You spoke for ${duration(seconds)}.`;
  const manner = pace > EASY_PACE.quickest ? 'That is quick' : pace < EASY_PACE.slowest ? 'That is unhurried' : 'That is easy to follow';
  return `You spoke for ${duration(seconds)}, at ${pace} words a minute. ${manner}.`;
}

/** The one thing that would help most next time. More than one is hard to keep in mind while speaking. */
export function adviceOn(report: Report, kind: PracticeKind): string {
  const { words, seconds, pace, silence, habits } = report;
  const isInterview = kind === 'interview';
  if (words === 0) return 'I did not catch any words. Come a little closer to the microphone, or type your answer, and we try again.';
  if (isInterview && (seconds === null ? words < FEW_WORDS : seconds < SHORT_ANSWER)) return 'There is room for more. Add one example: what happened, what you did, and how it ended.';
  if (isInterview && seconds !== null && seconds > LONG_ANSWER) return 'That is long for one answer. Keep the part you would miss most, and let them ask for the rest.';
  if (pace !== null && pace > EASY_PACE.quickest) return 'Leave a breath after every sentence. It feels long to you, and to nobody else.';
  const [habit] = habits;
  if (habit) return `You said “${habit.words}” ${times(habit.count)}. When it comes again, say nothing instead. A silence sounds sure of itself.`;
  if (silence > LONG_SILENCE) return `Your longest silence was ${duration(silence)}. That is allowed. Know your next sentence before you end this one, and it will be shorter.`;
  return 'I would change nothing. Say it once more, so that it becomes yours.';
}

/** What Mossback says when somebody has finished. */
export function reviewOf(report: Report, kind: PracticeKind): string {
  const advice = adviceOn(report, kind);
  return report.words === 0 ? advice : `${finding(report)} ${advice}`;
}

/** One line on the card. */
export interface Fact {
  readonly name: string;
  readonly value: string;
  readonly note: string | null;
}

/** How it differs from the last try, if there was one and it could be measured. */
function change(now: number, before: number | null | undefined, more: string, less: string): string | null {
  if (before === null || before === undefined) return null;
  const difference = Math.round(now) - Math.round(before);
  if (difference === 0) return 'the same as last time';
  return `${Math.abs(difference)} ${difference > 0 ? more : less} than last time`;
}

/** Everything that was measured, next to the last try at the same thing if there was one. */
export function factsOf({ words, seconds, pace, silence, habits }: Report, before: Report | null): readonly Fact[] {
  if (words === 0) return [];
  return [
    seconds === null
      ? { name: 'Length', value: plural(words, 'word'), note: 'typed, so there is no pace to measure' }
      : { name: 'Length', value: duration(seconds), note: change(seconds, before?.seconds, 'seconds longer', 'seconds shorter') },
    ...(pace === null ? [] : [{ name: 'Pace', value: `${pace} words a minute`, note: change(pace, before?.pace, 'more', 'fewer') ?? `${EASY_PACE.slowest} to ${EASY_PACE.quickest} is easy to follow` }]),
    ...(seconds === null ? [] : [{ name: 'Longest silence', value: silence < A_PAUSE ? 'only breaths' : duration(silence), note: null }]),
    { name: 'Words you lean on', value: habits.length === 0 ? 'none that stood out' : habits.map((habit) => `“${habit.words}” ${times(habit.count)}`).join(', '), note: null },
  ];
}
