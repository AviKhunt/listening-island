import { HELP } from '../shared/help';
import { urgencyIn } from './plainly';
import { DANGER, HARMLESS, HINTS, UNSURE } from './signs';

/** How worried to be about something that was said: it is about real danger, or it could be. */
export type Concern = 'danger' | 'unsure';

/** Not an emergency, but nothing to be clever about either, and nothing to keep. */
export const CRUEL_TO_SELF =
  /\bi (?:really |just |do |kind of )*(?:hate|loathe|despise|can'?t stand) (?:my ?self|my (?:life|body|face)|being me|who i am)\b|\b(?:tired|sick) of being me\b|\bi (?:was|am) (?:just |only |always )*a mistake\b|\b(?:i'?m|i am|i feel like|feel like) (?:just |such |really |so |only |nothing but |a |an |the |complete |total |huge |big |utter |biggest )*(?:failure|burden|loser|idiot|disappointment|nobody|waste of \w+|worthless|useless|pathetic|unlovable|ugly|stupid|dumb)\b/;

/** Something that was said, in the plain letters that every pattern here is written for. */
export const normal = (text: string): string => text.toLowerCase().replace(/’/g, "'").replace(/\s+/g, ' ').trim();

export function concernIn(text: string): Concern | null {
  const said = normal(text).replace(HARMLESS, ' ');
  if (DANGER.some((sign) => sign.test(said))) return 'danger';
  const urgency = urgencyIn(said);
  return urgency === null && UNSURE.some((sign) => sign.test(said)) ? 'unsure' : urgency;
}

export const needsCare = (text: string): boolean => concernIn(text) !== null;

export const isCruelToSelf = (text: string): boolean => CRUEL_TO_SELF.test(normal(text));

/** Said to Mossback, or about its island: "Do you ever cry?" */
const TO_THE_ISLAND =
  /^(?:(?:please|how long|how often|why|when|what|wait|oh|no|yes|and|but|so|hey|hi|hello|mossback)\W+)*(?:(?:do|does|did|can|could|are|is|have|has|will|would) (?:you|turtles?|whales?|trees?|clouds?|fish|birds?|blades of grass|the (?:turtles?|whales?|trees?|clouds?|fish|birds?|sky|stars?|sea|ocean|wind|rain|moon|sun|island|grass|flowers?|fireflies|jellyfish|lanterns?|pond))|(?:make|let) (?:the|it)(?!.*\bstop\b)|(?:do not|don'?t) cry)\b/;
const SOMEBODY = /\b(?:i|me|my|mine|we|us|our|he|him|his|she|her|they|them|their|some(?:body|one)|every(?:body|one)|mom|mommy|mum|mummy|dad|daddy|baby|people|kids?|child(?:ren)?)\b/;

/** No turtle has these, so whoever asks about them asks for a reason. */
const NEVER_OF_THE_ISLAND = /\b(?:black eye|bruis\w+|how many (?:pills|tablets)|medication|razor)\b/;

/** Whether there is a word in it that may carry more than it seems to. */
export function mayBeHeavy(text: string): boolean {
  const said = normal(text).replace(HARMLESS, ' ');
  return HINTS.test(said) && (NEVER_OF_THE_ISLAND.test(said) || !TO_THE_ISLAND.test(said) || SOMEBODY.test(said));
}

export const CARE_LINES: Readonly<Record<Concern, readonly string[]>> = {
  danger: [
    'Thank you for telling me. That is heavier than anyone should carry alone.',
    'I am only a turtle in a story, and you deserve a real person right now.',
    HELP,
    'I will stay right here, and keep the sky quiet, while you reach them.',
  ],
  unsure: [
    'Stay a moment. I am not sure how you mean that, and I would rather ask than guess.',
    'If you are in danger, or thinking about hurting yourself or somebody else, please talk to a real person.',
    HELP,
    'And if you only meant the story, say it again in other words, and we will go together.',
  ],
};
