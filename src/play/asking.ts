import { normal } from '../mind/care';

/** What can be done with the hands on the island. */
export const GAMES = ['draw', 'picture', 'stroke'] as const;
export type Game = (typeof GAMES)[number];

const LEAD = "(?:(?:hey|hi|hello|ok|okay|now|so|well|and|oh|please|mossback|then|maybe|yes)\\W+)*";
const WILLING = "(?:(?:can|could|may|might|shall|should|will|would) (?:you|we|i)(?: please)?|(?:i|we)(?:'d| would) (?:like|love) to|(?:i|we) (?:want|need) to|i wanna|i(?:'ll| will)|let(?:'s| us| me)|how about we)";
const LAST = '(?:\\W+(?:please|now|mossback|too|again|together))*\\W*$';
const STARRY = '(?: (?:in|on|with|into|onto|for|across) (?:the |your )?(?:stars?|sky|night sky))?';
const YOURS = "(?:you|the turtle|mossback|(?:your|the turtle's|its) (?:\\w+ )?(?:head|nose|face|chin|cheek|neck|beak|shell|moss|beard))";
const PICTURE = '(?:picture|photo|photograph|pic|selfie|screenshot|snapshot)';
const OF_US = '(?: (?:of|with) (?:us|me|you|this|that|it|the \\w+)(?: and (?:me|you|us|i|myself))?(?: together)?)?';

/** Only without saying what, because whatever has a name can be written there without any help. */
const WAYS: readonly (readonly [Game, RegExp])[] = [
  ['draw', new RegExp(`^${LEAD}(?:${WILLING} )?draw(?: (?:something|anything|a (?:picture|drawing)|another(?: one)?|one more))?${STARRY}${LAST}`)],
  ['picture', new RegExp(`^${LEAD}(?:${WILLING} )?(?:take|snap|shoot|make|save|get) (?:an?|another|one|our|my|your|the) ${PICTURE}${OF_US}${LAST}`)],
  ['picture', new RegExp(`^${LEAD}(?:an? )?${PICTURE}${OF_US}(?:\\W+please)\\W*$`)],
  ['stroke', new RegExp(`^${LEAD}\\W*(?:(?:${WILLING}|i) )?(?:pat|pet|stroke|touch|scratch|tickle|rub|boop|hug|cuddle)s? ${YOURS}${LAST}`)],
];

/** Whether somebody wants to do something with their hands, and what. */
export function playIn(text: string): Game | null {
  const said = normal(text);
  return WAYS.find(([, way]) => way.test(said))?.[0] ?? null;
}

const DONE = new RegExp(`^${LEAD}(?:i(?:'m| am| think i(?:'m| am)) (?:done|finished|ready)|i have finished|(?:all )?done|finished|ready|that(?:'s| is| was) (?:it|all|my drawing)|give it to the stars)${LAST}`);
const STOP = new RegExp(`^${LEAD}(?:(?:stop|quit|cancel)(?: (?:it|this|drawing|the drawing))?|never ?mind|forget (?:it|about it)|(?:let me |i want to )?go back|i (?:do not|don't) want to draw(?: anymore| any more)?)${LAST}`);

/** What somebody who is drawing wants when they speak. Everything else they say is not meant for the turtle. */
export function endIn(text: string): 'finish' | 'stop' | null {
  const said = normal(text);
  return DONE.test(said) ? 'finish' : STOP.test(said) ? 'stop' : null;
}
