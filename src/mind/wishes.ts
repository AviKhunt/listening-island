import { isNight, NIGHTFALL, SEASONS as YEAR, WONDERS, type Place, type Season, type Weather, type Wish, type Wonder, type World } from '../world/state';

/**
 * Turns plain speech into wishes the world can grant. Everything here is instant and works
 * without any model, so asking for snow never has to wait for a download.
 */
export interface Context {
  readonly name: string | null;
  readonly world: World;
  /** 0..1, injected so that surprises can be tested. */
  readonly chance: () => number;
}

export interface Heard {
  readonly wishes: readonly Wish[];
  /** They asked for their name in the stars, but never said what it is. */
  readonly needsName: boolean;
}

const VERBS =
  "make|let|let's|lets|bring|show|turn|change|give|start|summon|call|send|set|fill|light|launch|release|cover|take|carry|fly|dive|swim|go|put|plant|grow|sprout|sing|hum|play|paint|draw|write|spell|stop|end|clear|remove|hide|erase|surprise|impress|switch|calm|step|zoom|lift|land|come|drop|blow|get|see|reset|walk|visit|find|look|wrap|amaze|dazzle|wow|dim";
const LEAD = "(?:(?:hey|hi|hello|ok|okay|now|so|well|and|oh|please|mossback|um|uh|then|maybe|just)\\s+)*";

const IMPERATIVE = new RegExp(`\\b(?:${VERBS}|no more|enough|more|please|how about|what about|wake (?:up )?the sun|back to the|lights? (?:on|off|out))\\b`);
const POLITE = new RegExp(`^${LEAD}(?:can|could|would|will|may) (?:you|we|i|it|there)\\b`);
const WANTING = new RegExp(`^${LEAD}(?:(?:i|we)(?:'d| would) (?:like|love|prefer)|(?:i|we) (?:want|wish|need)|you (?:should|could|can|may)|why (?:don't|not)|is it possible)\\b`);
const STATEMENT = new RegExp(`^${LEAD}(?:i|i'm|i've|it|it's|he|she|they|we|we're|my|your|you|you're|this|that|that's|there|his|her|our|their|yesterday|today|once)\\b`);
const QUESTION = new RegExp(`^${LEAD}(?:do|does|did|have you|has|had|is|was|were|are|am|what|what's|why|when|where|who|how|which)\\b`);
const SUGGESTION = /^(?:what|how) about\b/;
/** "It's too dark" is a wish, put politely. */
const COMPLAINT = new RegExp(`^(?!.*\\b(?:was|were|yesterday)\\b)${LEAD}(?:(?:it|this|that|everything)(?:'s| is) )?(?:\\w+ ){0,2}too (?:dark|bright|light|cold|chilly|hot|warm)\\b`);
const TOO_MUCH = /\btoo much (?:snow|rain|thunder|lightning|fog|mist|haze)\b|\btoo many clouds\b|\b(?:snowing|raining|pouring) too (?:much|hard)\b|\btoo (?:snowy|rainy|stormy|foggy|misty|hazy|cloudy)\b/;
const NICE = 'would be (?:\\w+ )?(?:nice|lovely|great|good|beautiful|wonderful|perfect|cool|amazing|magical|fun)';
/** What people say around a thing they would like to see. Nothing else may be said about it: "I miss the snow", but not "I miss my dog". */
const WAYS_TO_LONG: readonly RegExp[] = [
  new RegExp(`^${LEAD}(?:do you have|have you got|(?:is|are) there|(?:i|we)(?:'ve| have) never (?:ever )?seen|(?:i|we) (?:really |so )?miss|(?:it|there) should be)\\b`),
  new RegExp(`^${LEAD}it ${NICE} (?:if (?:it|there) (?:was |were )?|to (?:see|have) )`),
  new RegExp(`\\b${NICE}$`),
];
/** "See you tomorrow morning" is a goodbye, and leaves the sun where it is. */
const PARTING = new RegExp(`^${LEAD}(?:see|call|text|ring|phone|meet|catch|join|visit) (?:you|ya|me|us|him|her|them)\\b|\\btomorrow\\b`);
const TALK = /\b(?:tell|story|stories|poem|joke|explain|describe|talk|think|know|remember|dream|means?|called|named)\b/;
const PERCEIVE = /\b(?:can|could|do|did) you (?:see|hear|feel|smell|remember)\b/;
const NEGATED = /\b(?:don't|do not|didn't|doesn't|won't|not)\b|^(?:\w+ )?never\b/;
/** "Do you" asks a question, but "do a trick" asks for one. */
const DOING = new RegExp(`^${LEAD}do (?:something (?:about|cool|crazy|special|magical|amazing|beautiful|impressive|fun)|(?:a|another|your|some|one more) (?:\\w+ )?tricks?)\\b`);
const OFF = /\b(?:stop|end|be over|be gone|no more|remove|hide|without|away|rid|(?:disappear|vanish)(?! (?:in|into|behind)\b)|(?:turn|switch|shut) (?:\w+ ){0,3}off|put (?:the \w+ )?out|erase|out of (?:the|my|our) way)\b|(?:^|\b(?:had|have|that's|that is|ok|okay|now|please) )enough\b/;
const FILLER = /\b(?:some|any|all|heavy|heavier|here|around|before|real|a|an|the|more|now|time|again|for|me|us|please|lots|of|falling|sky|and|in|with|to|big|little|beautiful|day)\b/g;

const WEATHERS: readonly (readonly [Weather, RegExp])[] = [
  ['snow', /\b(?:snow\w*|blizzard|flurries)\b/],
  ['storm', /\b(?:storm\w*|thunder\w*|lightning)\b/],
  ['rain', /\b(?:rain|rains|raining|rainy|drizzle|downpour|pour(?! (?:me|us|some|a|the|my|your|out|it)\b))\b/],
  ['mist', /\b(?:mist|misty|fog|foggy|haze|hazy)\b/],
  ['clear', /\bclear (?:the )?(?:sky|skies|weather|clouds|up(?! (?:my|some|a)\b))\b|\b(?:sunny|sunshine|cloudless|blue sk(?:y|ies)|(?:good|better|nice|fine|lovely) weather|clear sk(?:y|ies))\b/],
  // One cloud is where people keep their files.
  ['cloudy', /\b(?:clouds|cloudy|overcast)\b/],
];

const SEASONS: readonly (readonly [Season, RegExp])[] = [
  ['spring', /\b(?:spring(?! (?:break|roll|clean\w*)\b)|springtime|cherry blossoms?)\b|\b(?:trees?|flowers?|everything) (?:\w+ )?(?:bloom|blossom)\b/],
  ['summer', /\b(?:summer|summertime)\b|\bmake it (?:a (?:bit|little) )?(?:warm|hot)(?:t?er)?\b|\btoo (?:cold|chilly)\b|\blike (?:in )?(?:june|july|august)\b/],
  ['autumn', /\bautumn\b|\b(?:leaves|trees|forest) (?:\w+ ){0,3}(?:red|orange|gold|golden|yellow|brown|colou?rs?)\b|\b(?:to|be|into|it|like) fall\b(?=$| (?:please|now|again|here|season|already|instead)\b)|\bfall (?:colou?rs|season|leaves)\b|^fall$/],
  ['winter', /\b(?:winter|wintertime)\b|\bmake it (?:a (?:bit|little) )?cold(?:er)?\b|\btoo (?:hot|warm)\b|\blike (?:in )?(?:december|january|february)\b/],
];

const WONDER_NAMES: Readonly<Record<Wonder, RegExp>> = {
  aurora: /\b(?:auroras?(?: (?:borealis|australis))?|(?:northern|southern|polar) lights?)\b/,
  whale: /\bwhales?\b/,
  fireflies: /\b(?:fireflies|firefly|fire flies|lightning bugs?|glow ?worms?)\b/,
  butterflies: /\b(?:butterflies|butterfly)\b/,
  lanterns: /\b(?:(?:paper|sky|chinese|floating|wishing) )?lanterns?\b|\b(?:paper|sky) (?:lamps?|lights?|balloons?)\b/,
  meteors: /\b(?:meteors?(?: showers?)?|(?:shooting|falling) stars?|comets?|stars? (?:\w+ )?(?:fall|fly|race|shoot|streak|drop)(?:ing)?)\b/,
  rainbow: /\brainbows?\b/,
  fireworks: /\bfire ?works?(?: display)?\b/,
};

const HOURS: readonly (readonly [number, RegExp])[] = [
  [0, /\bmidnight\b/],
  [18.3, /\b(?:sunset|sun set|sundown|golden hour|evening)\b|\b(?:pink|orange|purple|golden) (?:sky|skies|clouds)\b|\b(?:sky|clouds) (?:\w+ ){0,3}(?:pink|orange|purple|golden)\b|\bsun (?:\w+ )?(?:go|goes|going|sink|sinks|sinking) down\b/],
  [19.2, /\b(?:dusk|twilight|blue hour)\b/],
  [6.4, /\b(?:sunrise|sun rise|dawn|daybreak)\b|\bsun (?:\w+ )?(?:come|comes|coming|go|goes|going) up\b/],
  [8, /\bmorning\b/],
  [12, /\b(?:noon|midday)\b/],
  [15, /\bafternoon\b/],
  [NIGHTFALL, /\b(?:night|nighttime|nightfall|dark(?! (?:chocolate|coffee|roast|blue|green|hair|web|matter)\b)|darkness|stars|moon|moonlight)\b/],
  // "Another day" and "a day off" have nothing to do with the sun.
  [10, /\b(?:day ?time|daylight|sunlight)\b|\b(?:it|be|to|into|back|back the|bring the|want) day\b(?! off)|^day\b(?= (?:please|again|now)|$)/],
];
const CLOCK = /\b(\d{1,2})(?::(\d{2}))? ?(am|pm|o'clock)\b/;
const DARKER = /\b(?:darker|dim|less (?:bright|light)|too (?:bright|light)|make it later)\b/;
const LIGHTER = /^(?!.*\ba lighter$).*\b(?:brighter|lighter)(?= (?:please|now|again|here|outside|sky|up)\b|$)|\b(?:more light|less dark|too dark|make it earlier|lights? (?:back )?on|on the (?:\w+ )?lights?)\b/;
const EVENING = '(?:mornings?|evenings?|afternoons?|nights?|noon|midday|midnight|dawn|dusk|sunrise|sunset|twilight)';
const YEARLY = '(?:spring|summer|autumn|fall|winter)';
/** "In the morning", "by 7 am", "next summer": when something happens, and no wish for that time. */
const WHEN = new RegExp(
  `\\b(?:in|by|until|till|before|after|for|during|since|around|over|at|on|every|each|this|that|tomorrow|next|last|all|most|one|some) (?:(?:the|a|an|early|late|whole) )*(?:${EVENING}|${YEARLY}|\\d{1,2}(?::\\d{2})? ?(?:am|pm|o'clock))\\b|\\b(?:my|your|a|an) ${EVENING} (?:coffee|tea|run|walk|shift|class|meeting|routine|off|out|person|owl|job)\\b`,
);
/** Unless it is the island that should look like it. */
const SCENE = /\b(?:sky|world|island|sun|lights?|here|everything|show)\b|\b(?:turn|set|change|switch|make|let) (?:it|this|there|the)\b|\bit (?:be|was|were)\b|\bsee (?!(?:my|him|her|them|a|an|the (?:doctor|dentist))\b)|\bwalk\b(?! (?:to|the|my|our|him|her)\b)/;
/** The only way to switch the sun off is to make it night. */
const LIGHTS_OUT = /\b(?:off|out|away|rid of|no more|hide|remove|without) (?:the )?(?:sun|lights?)\b|\b(?:sun|lights?) (?:off|out|away)\b/;
const NIGHT_OVER = /\b(?:end|stop|no more|enough|rid of) (?:the |this |all the )?(?:night|dark|darkness)\b|\b(?:night|dark|darkness) (?:to |must |should )?(?:end|stop|be over|go away)\b/;
const DAWN_OF_DAY = 10;
const SUN = /\bsun(?:ny|shine)?\b(?! (?:\w+ )?\w+ (?:up|down)\b)/;
const LAST_LIGHT = 18.6;

const SPACE = /\b(?:to|into|through|towards?|visit) (?:the |outer |deep )*(?:space|moon|stars|cosmos|orbit)\b|\b(?:to|into|through|towards?|visit|past|around|among|see) (?:the |an? |another |other )*(?:planets?|galax(?:y|ies)|universe|milky way|mercury|venus|mars|jupiter|saturn|uranus|neptune|pluto)\b|\bouter space\b|\b(?:show me|see|in|want) (?:deep )?space\b|^(?:deep )?space(?: please| now)*$/;
/** "To water the plants" has nothing to do with it, and neither has diving into work. */
const SEA = /\b(?:under|beneath|below) (?:the )?(?:sea|ocean|water|waves)\b|\b(?:into|to|in) the (?:sea|ocean|water|waves|deep)\b|\bunderwater\b|\bdiv(?:e|ing)\b(?=$| (?:in|down|deep|deeper|under|below|with|now|please|again)\b)|\bgo swimming\b|\b(?:want to|let's|let us|can we|can i|could we) swim$/;
/** Living there is something else. */
const BY_THE_SEA = /\b(?:next|close|closer|near|nearer) to the (?:sea|ocean|water|waves)\b/;
/** Two words are enough to go there: "outer space", "underwater please". */
const FAR_AWAY = /^(?:(?:outer |deep )?space|under ?water|under the (?:sea|ocean))(?: please| now)*$/;
const HOME = /\b(?:take|bring|carry|go|fly|swim|get|come)\b.*\b(?:home\b(?! with)|back up|back to (?:the )?(?:sky|clouds|earth|surface))\b|\b(?:resurface|to the surface|above the clouds)\b/;
/** Only means home to somebody who is far away. */
const BACK = /\b(?:go|take (?:me|us)) back(?: now| please| there)*$|\bback to the (?:sky|clouds|island)\b|\bget (?:me|us) out\b|\b(?:want to|can we|can i|let me|let's|let us) (?:leave|get out|go)(?: now| please| here| of here| this place| space| the (?:sea|ocean|water|moon))*$/;
/** "Make it stop" can only be about whatever is in the sky. */
const STOP_IT = /\b(?:make (?:it|this|that|them|these|those) (?:stop|go away)|stop (?:it|this|that|them|these|those))(?: please| now)*$/;

const HOW_BIG = /\bhow (?:big|large|huge|tall|long|enormous) (?:are you|you (?:really )?are)\b|\bwhat do you look like\b/;
const RISE = /\b(?:step back|zoom out|pull back|(?:you|it|this|everything|all|island|turtle|forest|view|look|down) from above|bird'?s? eye|(?:make|help) me fly|lift me|fly me|take me up|fly (?:up|away|around|high|higher)|(?:see|show me) (?:(?:all|the whole|the rest|more) of you|the (?:whole|entire|full) (?:turtle|island|thing))|show yourself|your (?:whole|entire|full) (?:body|self|size)|from (?:the )?outside|from far away|(?:let me|want to) (?:see you|fly(?! to\b))|let(?:'s| us) fly)\b|^fly(?: please| now)*$/;
const LAND = /\b(?:(?:put|bring|take|let) me (?:back )?down|land(?! (?:a|an|the|my|this|that)\b)|back (?:down|(?:on|to|onto) the island)|zoom in|(?:on|to) the ground)\b|\b(?:want to|let's|let us|can we|can i|could we|let me) (?:go|come|get|climb) down(?: now| again| please| there)*$/;
const PLACES: readonly (readonly [Place, RegExp])[] = [
  ['face', /\byour (?:face|head|eyes?|nose|mouth|beard|smile)\b|\b(?:closer|nearer)\b(?! to (?!you\b))|\bback to you\b/],
  ['pond', /\b(?:pond|lake|fish|koi|lil(?:y|ies))\b/],
  ['tree', /\b(?:trees?|forest|woods|hill)\b/],
];
const GOING = /\b(?:(?:take|bring|lead|carry|guide|show|let) (?:me|us)|see|visit|go(?! (?:red|orange|yellow|gold\w*|green|brown|white|dark|quiet|wild)\b)|walk|get|come|look|find)\b/;
const WHERE = /\bwhere(?:'s| is| are)\b/;
/** A tree of their own to plant, or a lake of their own somewhere else. */
const ELSEWHERE = /\b(?:plant|grow|sprout|add|another|more|my|our|his|her|their)\b/;
const SONG = /\b(?:sing|song|lullaby|hum)\b|\bplay (?:me |us )?(?:some |a )?(?:music|song|tune)\b/;
const CALM = /\bcalm\b|\breset\b|^(?!.*\bi could\b).*\bstart over\b|\bstop (?:everything|it all|all)\b|\bback to normal\b|\bpeace and quiet\b/;
const SURPRISE = /\b(?:surprise|impress|amaze|dazzle|wow) me\b|\bblow my mind\b|\bsomething (?:amazing|beautiful|magical|crazy|cool|special|impressive|fun)\b(?! (?:for|to|about|with|at|that)\b)|\bsomething (?:i|we)(?:'ll| will) never forget\b|\bsome magic\b|\b(?:do|show me) (?:\w+ ){1,3}tricks?\b/;

const PLANTS = /\b(?:trees?|saplings?|seeds?|flowers?|forests?|cherry|oaks?|pines?|maples?|blossoms?|plant (?:something|anything|one))\b/;
/** Flowers from a shop, or in need of a watering can. */
const CUT_FLOWERS = /\b(?:buy|order|send|pick|to water)\b/;
const PLANTING = /\b(?:plant|grow|sprout|add|give|put|want|more|another|need)\b/;
const COUNTS: Readonly<Record<string, number>> = { two: 2, three: 3, four: 4, five: 5, some: 3, few: 3, many: 5, forest: 5 };
const MOST_AT_ONCE = 5;

const NOT_FOR_STARS = /\b(?:poem|story|letter|code|essay|song|email|book|note|function|program)\b/i;
const WRITING: readonly RegExp[] = [
  /\b(?:write|spell|put|draw|paint|show)\b[^"“”]*["“]([^"”]+)["”]/i,
  /\b(?:in|with|across|on)\s+the\s+(?:stars?|sky),?\s+(?:please\s+)?(?:write|spell|draw|put)\s+(.+?)(?:,?\s+please)?[.!?]*$/i,
  /\b(?:write|spell(?:\s+out)?|draw|put|paint|print)\s+(?:me\s+)?(.+?)\s+(?:up\s+)?(?:in|with|on|across|using|among|into|out of)\s+(?:the\s+|your\s+)?(?:night\s+|little\s+)?(?:stars?|sky|heavens?)\b/i,
  /^(?:(?:please|now|hey|mossback|can you|could you|would you|will you|and),?\s+)*(?:write|spell(?:\s+out)?)\s+(.+?)(?:,?\s+please)?[.!?]*$/i,
];
/** "Write it in the stars" does not say what to write, and "write something" leaves it to Mossback. */
const NO_WORDS = /^(?:it|that|this|them|these|those)(?: (?:all|down|up|out))*$/i;
const ANY_WORDS = /^(?:(?:something|anything|whatever)\b.*|(?:a|an|any|some|one) (?:\w+ )?(?:words?|message|sentence|line|note)(?: (?:to|for|about)\b.*)?)$/i;
const OWN_WORDS = ['you are here', 'stay a while', 'still here', 'be kind', 'hello, small one'] as const;
const ERASE = /\b(?:erase|remove|clear|wipe)\b.*\b(?:words?|writing|letters?|text|names?)\b/;

const normal = (text: string): string =>
  text
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/\bgood ?(?:morning|evening|night|afternoon)\b/g, ' ')
    .replace(/[^a-z0-9':.!?;, ]+/g, ' ');

const clauses = (text: string): string[] =>
  text
    .split(new RegExp(`[.!?;,]+|\\b(?:and then|then|but|because)\\b|\\band (?=(?:${VERBS})\\b)`))
    .map((c) => c.replace(/\s+/g, ' ').trim())
    .filter(Boolean);

/** Everything that can be wished for by its name. The wonders come first, because "shooting stars" are not just stars. */
const THINGS = [...Object.values(WONDER_NAMES), ...[...WEATHERS, ...SEASONS, ...HOURS].map(([, pattern]) => pattern)].map(({ source }) => new RegExp(source, 'g'));
/** "Lift the fog", "no rain". Clearing the sky itself is a wish of its own. */
const BEGONE = new RegExp(
  `\\b(?:clear|lift|melt|part|chase|blow|drive|do something about|no|less|without)(?: away| up| off)? (?:(?:any|the|this|that|all|of) )*(?:${[...Object.values(WONDER_NAMES), ...WEATHERS.filter(([kind]) => kind !== 'clear').map(([, pattern]) => pattern)].map(({ source }) => source).join('|')})`,
);
const DISLIKES = new RegExp(`^${LEAD}(?:i|we)(?:'m|'re|'ve| am| are| have)? (?:(?:really|so|just) )?(?:hate|dislike|(?:don't|do not|can't|cannot) (?:like|want|need|stand)|(?:tired|sick) of|had enough(?: of)?)(?: all)?(?: this| that| these| those)?\\b`);

/** Nothing but the thing itself: "snow", "northern lights please". */
function isBare(clause: string): boolean {
  const left = THINGS.reduce((rest, thing) => rest.replace(thing, ' '), clause);
  return left !== clause && left.replace(FILLER, ' ').trim() === '';
}

const isLonging = (clause: string): boolean => WAYS_TO_LONG.some((words) => words.test(clause) && isBare(clause.replace(words, ' ')));
const isDislike = (clause: string): boolean => DISLIKES.test(clause) && isBare(clause.replace(DISLIKES, ' '));

function isRequest(clause: string): boolean {
  if (TALK.test(clause) || PERCEIVE.test(clause) || PARTING.test(clause)) return false;
  if (WANTING.test(clause) || COMPLAINT.test(clause) || TOO_MUCH.test(clause) || isLonging(clause) || isDislike(clause)) return true;
  if (NEGATED.test(clause)) return false;
  if (POLITE.test(clause) || SUGGESTION.test(clause) || DOING.test(clause) || FAR_AWAY.test(clause) || isBare(clause)) return true;
  return !STATEMENT.test(clause) && !QUESTION.test(clause) && (IMPERATIVE.test(clause) || BEGONE.test(clause));
}

/** Whether somebody asks for something, even if no rule here knows what it is. */
export const asks = (text: string): boolean => clauses(normal(text)).some(isRequest);

function writingIn(said: string, { name, chance }: Context): Heard | null {
  const text = said.replace(/\s+/g, ' ');
  if (NOT_FOR_STARS.test(text) || /\bi (?:write|draw|paint|put|spell)\b/i.test(text)) return null;
  const found = WRITING.map((pattern) => text.match(pattern)?.[1]).find(Boolean);
  if (!found) return null;
  const words = found.replace(/["“”]/g, '').replace(/^(?:the words?|the name|the letters?)\s+/i, '').replace(/[.!?,]+$/, '').trim();
  const quoted = /["“]/.test(text);
  if (!quoted && NO_WORDS.test(words)) return { wishes: [], needsName: false };
  if (!quoted && ANY_WORDS.test(words)) return { wishes: [{ kind: 'write', text: OWN_WORDS[Math.floor(chance() * OWN_WORDS.length)] ?? OWN_WORDS[0] }], needsName: false };
  if (/^my (?:own )?name$/i.test(words)) return name ? { wishes: [{ kind: 'write', text: name }], needsName: false } : { wishes: [], needsName: true };
  const special = /^your (?:own )?name$/i.test(words) ? 'Mossback' : /^(?:an?|my|the|big)?\s*(?:big )?hearts?$/i.test(words) ? '♥' : words;
  return { wishes: [{ kind: 'write', text: special }], needsName: false };
}

function hourIn(clause: string, world: World): number | null {
  const clock = clause.match(CLOCK);
  if (clock) {
    const hour = Number(clock[1]) % 12;
    const later = clock[3] === 'pm' || (clock[3] === "o'clock" && Number(clock[1]) < 6);
    return hour + (later ? 12 : 0) + Number(clock[2] ?? 0) / 60;
  }
  if (DARKER.test(clause)) return world.hour < LAST_LIGHT && world.hour > 5 ? LAST_LIGHT : NIGHTFALL;
  if (LIGHTER.test(clause)) return DAWN_OF_DAY;
  // There is no sunshine at night.
  return HOURS.find(([, pattern]) => pattern.test(clause))?.[0] ?? (SUN.test(clause) && isNight(world.hour) ? DAWN_OF_DAY : null);
}

const after = (season: Season): Season => YEAR[(YEAR.indexOf(season) + 1) % YEAR.length];

/** The season asked for, or the one that follows it when it should end. */
function seasonIn(clause: string, off: boolean): Season | null {
  const found = SEASONS.find(([, pattern]) => pattern.test(clause))?.[0] ?? null;
  return off && found ? after(found) : found;
}

function plantingIn(clause: string): Wish[] {
  if (!PLANTS.test(clause) || !PLANTING.test(clause) || CUT_FLOWERS.test(clause)) return [];
  const digits = Number(clause.match(/\b\d+\b/)?.[0] ?? 0);
  const word = clause.split(' ').find((w) => Object.hasOwn(COUNTS, w));
  const count = Math.min(MOST_AT_ONCE, digits || (word ? COUNTS[word] : 1));
  return Array.from({ length: count }, () => ({ kind: 'grow' }));
}

const placeIn = (clause: string): Place | null => (ELSEWHERE.test(clause) ? null : (PLACES.find(([, pattern]) => pattern.test(clause))?.[0] ?? null));

function surprise({ world, chance }: Context): Wish {
  const fresh = WONDERS.filter((w) => !world.wonders[w]);
  const wonder = fresh[Math.floor(chance() * fresh.length)] ?? 'aurora';
  return { kind: 'summon', wonder, on: true };
}

function weatherIn(clause: string, off: boolean): Weather | null {
  const found = WEATHERS.find(([, pattern]) => pattern.test(clause))?.[0] ?? (SUN.test(clause) && !off ? 'clear' : null);
  return found && off ? 'clear' : found;
}

const isThere = (wish: Wish, world: World): boolean => {
  if (wish.kind === 'summon') return world.wonders[wish.wonder];
  return wish.kind === 'season' ? wish.season === after(world.season) : wish.kind === 'weather' && world.weather !== 'clear';
};

/** Whatever is falling or flying up there, told to stop. */
const endingAll = ({ weather, wonders }: World): readonly Wish[] => [
  ...(weather === 'clear' ? [] : [{ kind: 'weather', weather: 'clear' } as const]),
  ...WONDERS.filter((wonder) => wonders[wonder]).map((wonder) => ({ kind: 'summon', wonder, on: false }) as const),
];

function wishesInClause(clause: string, context: Context): readonly Wish[] {
  // "I don't like the rain" is just talk on a clear day.
  if (isDislike(clause)) return wishesInClause(`no more ${clause.replace(DISLIKES, ' ').trim()}`, context).filter((wish) => isThere(wish, context.world));
  if (SURPRISE.test(clause)) return [surprise(context)];
  if (CALM.test(clause)) return [{ kind: 'calm' }];
  if (HOME.test(clause) || (context.world.realm !== 'sky' && BACK.test(clause))) return [{ kind: 'travel', realm: 'sky' }, { kind: 'view', view: 'stand' }];
  if (STOP_IT.test(clause)) return endingAll(context.world);
  const journey = SPACE.test(clause) ? 'space' : SEA.test(clause.replace(BY_THE_SEA, ' ')) ? 'sea' : null;
  if (journey) return [{ kind: 'travel', realm: journey }];
  if (ERASE.test(clause)) return [{ kind: 'write', text: '' }];

  const off = OFF.test(clause) || TOO_MUCH.test(clause) || BEGONE.test(clause);
  const wonders = WONDERS.filter((w) => WONDER_NAMES[w].test(clause));
  // "Meteor shower" is not rain, and "falling stars" is not a time of day.
  const rest = wonders.reduce((left, w) => left.replace(WONDER_NAMES[w], ' '), clause);
  // "Let the lanterns fly up" is about the lanterns.
  const theirs = wonders.length > 0 && !/\b(?:me|us|i|we)\b/.test(rest) ? rest.replace(/\bfly\b/g, ' ') : rest;
  const place = GOING.test(rest) ? placeIn(rest) : null;
  const planted = place ? [] : plantingIn(rest);
  const weather = weatherIn(rest, off);
  const isOnlyWhen = WHEN.test(rest) && !SCENE.test(rest) && !weather && !wonders.length && !isBare(rest);
  const season = weather || planted.length || isOnlyWhen ? null : seasonIn(rest, off);
  const hour = planted.length ? null : LIGHTS_OUT.test(rest) ? NIGHTFALL : NIGHT_OVER.test(rest) ? DAWN_OF_DAY : off || isOnlyWhen ? null : hourIn(rest, context.world);
  return [
    ...(season ? [{ kind: 'season', season } as const] : []),
    ...(weather ? [{ kind: 'weather', weather } as const] : []),
    ...(hour === null ? [] : [{ kind: 'time', hour } as const]),
    ...wonders.map((wonder) => ({ kind: 'summon', wonder, on: !off }) as const),
    ...planted,
    ...(SONG.test(rest) && !off ? [{ kind: 'sing' } as const] : []),
    ...(place ? [{ kind: 'visit', place } as const] : RISE.test(theirs) ? [{ kind: 'view', view: 'fly' } as const] : LAND.test(rest) ? [{ kind: 'view', view: 'stand' } as const] : []),
  ];
}

/** Asking twice in one breath only counts for trees. */
const isNewWish = (wish: Wish, at: number, all: readonly Wish[]): boolean =>
  wish.kind === 'grow' || all.findIndex((other) => JSON.stringify(other) === JSON.stringify(wish)) === at;

export function hear(text: string, context: Context): Heard {
  const writing = writingIn(text, context);
  if (writing) return writing;
  const said = normal(text);
  // Asking how big Mossback is deserves to be shown, not told.
  if (HOW_BIG.test(said)) return { wishes: [{ kind: 'view', view: 'fly' }], needsName: false };
  const sought = WHERE.test(said) ? placeIn(said) : null;
  if (sought) return { wishes: [{ kind: 'visit', place: sought }], needsName: false };
  const wishes = clauses(said).filter(isRequest).flatMap((clause) => wishesInClause(clause, context));
  return { wishes: wishes.filter(isNewWish), needsName: false };
}
