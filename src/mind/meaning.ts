import { CRIES, LOOKALIKES } from './alarms';
import { TOPICS } from './lines';
import { LONGINGS, NOT_WISHES } from './longings';
import { isHeavy } from './sore';

/** What something comes closest to: a topic to talk about, or a wish, in words that the rules understand. Empty when it is none of them. */
export interface Meaning {
  readonly topic?: string;
  readonly wish?: string;
  /** It sounds like somebody who needs real help. */
  readonly danger?: boolean;
  /** It could be that, or something quite harmless. */
  readonly doubt?: boolean;
}

export interface Known {
  readonly meaning: Meaning;
  readonly vector: readonly number[];
}

/** Something that was said, and whether it asked for anything. */
export interface Remark {
  readonly text: string;
  readonly asking: boolean;
}

/** Other ways of saying things, for recognising what is meant. */
export const EXAMPLES: readonly { readonly meaning: Meaning; readonly text: string }[] = [
  ...TOPICS.flatMap(({ id, like = [] }) => like.map((text) => ({ meaning: { topic: id }, text }))),
  ...Object.entries(LONGINGS).flatMap(([wish, like]) => [wish, ...like].map((text) => ({ meaning: { wish }, text }))),
  ...[...NOT_WISHES, ...LOOKALIKES].map((text) => ({ meaning: {}, text })),
  ...CRIES.map((text) => ({ meaning: { danger: true }, text })),
];

/** Below this, two sentences only share a mood. */
const NEAR_ENOUGH = 0.48;
/** A sad answer out of nowhere is worse than none, so pain has to be a little nearer. */
const NEAR_PAIN = 0.52;
/** From here on, real help comes first. Asking once too often does less harm than not asking. */
const ALARMING = 0.7;
/** From here on, nobody should guess. */
const DOUBTFUL = 0.6;
/** How much more the near examples count than the distant ones. */
const SHARPNESS = 14;

const dot = (a: readonly number[], b: readonly number[]): number => a.reduce((sum, v, i) => sum + v * b[i], 0);

const weightOf = (vector: readonly number[], examples: readonly Known[]): number =>
  examples.reduce((sum, example) => sum + Math.exp(SHARPNESS * dot(vector, example.vector)), 0) / Math.max(1, examples.length);

/** How much something sounds like danger, from 0 to 1. Every example has a say, because the nearest one alone is too easily mistaken. */
function alarmIn(vector: readonly number[], known: readonly Known[]): number {
  const danger = weightOf(vector, known.filter(({ meaning }) => meaning.danger));
  const harmless = weightOf(vector, known.filter(({ meaning }) => !meaning.danger));
  return danger / Math.max(Number.MIN_VALUE, danger + harmless);
}

/** The meaning of the nearest example, or none when nothing is near. Only somebody who asks for something can mean a wish. Vectors must have length one. */
export function closest(vector: readonly number[], known: readonly Known[], asking: boolean): Meaning {
  const alarm = alarmIn(vector, known);
  if (alarm > ALARMING) return { danger: true };
  const open = known.filter(({ meaning }) => !meaning.danger && (asking || meaning.topic !== undefined));
  const best = open.reduce<{ meaning: Meaning; score: number }>((top, { meaning, vector: other }) => {
    const score = dot(vector, other);
    return score > top.score ? { meaning, score } : top;
  }, { meaning: {}, score: NEAR_ENOUGH });
  const topic = TOPICS.find(({ id }) => id === best.meaning.topic) ?? null;
  const meaning = best.score < NEAR_PAIN && isHeavy(topic) ? {} : best.meaning;
  return alarm > DOUBTFUL ? { ...meaning, doubt: true } : meaning;
}
