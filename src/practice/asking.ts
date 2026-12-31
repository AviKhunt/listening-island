import { normal } from '../mind/care';
import type { PracticeKind } from './questions';

/** What can be said to a partner in practice. Everything else is part of the answer. */
export type Command = 'done' | 'again' | 'next' | 'stop';

const LEAD = "(?:(?:hey|hi|hello|ok|okay|now|so|well|and|oh|please|mossback|um|uh|then|maybe|just|yes|alright)\\W+)*";
/** Somebody who has to talk to somebody about something wants to be answered, and not measured. */
const NOT_TO_ANYBODY = '(?! (?:to|with)\\b)';
const TALKS = '(?:talk|speech|presentation|pitch|toast|keynote|demo|introduction|lecture|eulogy)';
const PRACTISE = '(?:practi[cs]e|rehearse|prepare(?: for)?|train(?: for)?|run through|go over)';
const WILLING = "(?:(?:can|could|may|will|would) (?:you|we|i)|(?:i|we)(?:'d| would) (?:like|love) to|(?:i|we) (?:want|need|have) to|let(?:'s| us| me)|help me(?: to)?|how about we)";

const INTERVIEW: readonly RegExp[] = [
  new RegExp(`^${LEAD}(?:${WILLING} )?(?:(?:help|let) me (?:to )?)?${PRACTISE} (?:\\w+ ){0,3}(?:interviews?|interviewing)\\b`),
  new RegExp(`^${LEAD}(?:${WILLING} )?(?:please )?interview me\\b`),
  new RegExp(`^${LEAD}(?:${WILLING} )?(?:(?:do|try|give me|start|have) )?(?:an? |some )?(?:mock|practice) interviews?\\b`),
  new RegExp(`^${LEAD}(?:${WILLING} )?(?:please )?ask me (?:\\w+ ){0,3}interview questions?\\b`),
  // Nothing was said about what for. An interview shows best how it works.
  new RegExp(`^${LEAD}(?:${WILLING} )?(?:start )?practi[cs](?:e|ing)(?: with (?:you|me))?\\W*$`),
];
const TALK: readonly RegExp[] = [
  new RegExp(`^${LEAD}(?:${WILLING} )?(?:(?:help|let) me (?:to )?)?${PRACTISE} (?:\\w+ ){0,3}(?:${TALKS}|speaking|talking)\\b${NOT_TO_ANYBODY}`),
  new RegExp(`^${LEAD}(?:${WILLING} )?listen to (?:my|this) (?:\\w+ ){0,2}${TALKS}\\b`),
];

/** Whether somebody wants to practice speaking, and what for. */
export function practiceIn(text: string): PracticeKind | null {
  const said = normal(text);
  if (INTERVIEW.some((way) => way.test(said))) return 'interview';
  return TALK.some((way) => way.test(said)) ? 'talk' : null;
}

const PLAINLY_DONE = "(?:i(?:'m| am) (?:done|finished)|that(?:'s| is) (?:it|all|the end|my answer))";
const DONE = `(?:${PLAINLY_DONE}|the end|(?:i(?:'ve| have) )?finished|done)`;
const WHOLE: readonly (readonly [Command, RegExp])[] = [
  ['done', new RegExp(`^${LEAD}${DONE}(?:\\W+(?:now|thank you|thanks|mossback))*\\W*$`)],
  ['again', new RegExp(`^${LEAD}(?:(?:let me |i(?:'ll| will) )?(?:try|say|do) (?:it |that |this )?(?:again|once more|one more time)|(?:once )?(?:again|more)|one more time|start over)\\W*$`)],
  ['next', new RegExp(`^${LEAD}(?:(?:ask me )?(?:the |a )?(?:next|another|a different|different) (?:question|one)|next|skip(?: (?:it|this|that)(?: (?:one|question))?)?)\\W*$`)],
  ['stop', new RegExp(`^${LEAD}(?:stop|end|leave|quit)(?: (?:the )?(?:practi[cs]ing|practi[cs]e|interview|rehearsal|now))?\\W*$`)],
];
/** A breath in the middle of an answer may leave a word like "quit" or "done" on its own, so there it takes more than one word. */
const IN_AN_ANSWER: readonly (readonly [Command, RegExp])[] = [
  ['done', new RegExp(`^${LEAD}${PLAINLY_DONE}(?:\\W+(?:now|thank you|thanks|mossback))*\\W*$`)],
  ['again', new RegExp(`^${LEAD}let me (?:(?:try|say|do) (?:it |that |this )?(?:again|once more|one more time)|start (?:over|again))\\W*$`)],
  ['next', new RegExp(`^${LEAD}(?:(?:ask me )?(?:the |a )?(?:next|another|a different) question|skip (?:this|that|the) question)(?:\\W+please)?\\W*$`)],
  ['stop', new RegExp(`^${LEAD}(?:stop|end|quit) (?:the )?(?:practi[cs]ing|practi[cs]e|interview|rehearsal)\\W*$`)],
];
const SMALL_WORDS = '(?:(?:and|so|okay|ok|well|then|yes|alright|um|uh)[,\\s]+)*';
/** "That is all" may also be the end of a sentence like "We had a weekend, and that is all". */
const LAST_WORDS = new RegExp(`(?:[.!?…]\\s*${SMALL_WORDS}${PLAINLY_DONE}|,\\s*${SMALL_WORDS}i(?:'m| am) done)[.!?…\\s]*$`, 'i');

/** `isAnswering` for words that were spoken while an answer was expected. */
export const commandIn = (text: string, isAnswering = false): Command | null => (isAnswering ? IN_AN_ANSWER : WHOLE).find(([, way]) => way.test(normal(text)))?.[0] ?? null;

/** How the hearing model writes "I am done" and "That's it" now and then. Somebody called Don says so at the beginning, not at the end. */
const MISHEARD = /^(?:i(?:'m| am) (?:don|dun|dawn)|that's his)\W*$/;
export const soundsDone = (text: string): boolean => MISHEARD.test(normal(text));

/** Takes "That's it" off the end of an answer. Null when the answer does not end with it. */
export function endedWith(text: string): string | null {
  const at = text.replaceAll('’', "'").search(LAST_WORDS);
  return at < 0 ? null : text.slice(0, at + 1).replace(/,$/, '.');
}
