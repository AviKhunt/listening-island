const MAX_NAME = 40;

const wordsOf = (...lines: readonly string[]): ReadonlySet<string> => new Set(lines.join(' ').split(' '));

/** Never a name, whatever comes before it. */
const NEVER = wordsOf(
  "a an the and or but of with as so just really very not no yes yeah yep nope okay ok sure maybe perhaps hello hi hey what who why how when where if thanks thank nothing something anything whatever nobody none",
  "here there back from in at on by after before your my it that this again now then soon later tomorrow tonight today anytime never always human mossback turtle please i i'm i'd i'll",
  'going trying feeling looking working thinking leaving listening speaking typing um uh erm hmm hm ah lol haha idk dunno guess test testing hard difficult easy long short safe gone important secret mind',
  'honestly actually basically seriously literally probably possibly hopefully unfortunately definitely certainly absolutely exactly finally clearly obviously currently usually anyway besides also',
  'listen look see first dude man bro mate gosh god omg damn amazing awesome beautiful incredible gorgeous lovely stunning interesting wonderful fantastic brilliant perfect unbelievable impressive insane funny weird strange',
);
/** Only a name for somebody who says so plainly: "I am Christian" may be about church. */
const SELDOM = wordsOf(
  'tired happy sad sorry fine good great well bad lost lonely hungry thirsty sleepy dizzy afraid scared glad excited bored sick ready done new alone anxious nervous angry curious confused stressed busy cold hot broke',
  'exhausted worried annoyed amazed impressed delighted thrilled disappointed surprised shocked frustrated embarrassed ashamed retired unemployed single married pregnant crazy lazy silly serious lucky old young late early',
  'right wrong free better worse real alive poor famous blind deaf online outside inside awake asleep home stuck bye goodbye stop wait pardon excuse wow whoa cool nice sing surprise',
  'canadian american mexican brazilian indian pakistani bangladeshi nepali chinese japanese korean vietnamese filipino indonesian malaysian thai british english scottish irish welsh french german',
  'dutch spanish italian portuguese greek polish swedish norwegian danish finnish russian ukrainian turkish iranian persian iraqi arab egyptian israeli nigerian kenyan ethiopian african asian european australian',
  'muslim christian catholic jewish hindu sikh buddhist atheist vegan vegetarian gay straight trans',
);
/** "I'm starving" says how somebody is, not who. */
const DOING = /^\p{Ll}{3,}ing$/u;
/** Everyday words that are also somebody's name, once they have been asked for one. */
const ALSO_NAMES = /^(?:it'?s |i'?m |i am )?(?:aurora|autumn|christian|dawn|forest|joy|lucky|misty|moon|rain|rich|robin|sky|star|stormy|summer|sunny|winter)[\s.!]*$/i;

const LEAD_IN = new RegExp(
  `^(?:${[
    'um+', 'uh+', 'er+', 'well', 'oh', 'hi', 'hello', 'hey', 'there', 'so', 'okay', 'ok', 'yes', 'sure', 'just', 'mossback', '(?:nice|good|great|lovely|pleased) to meet you',
    "it's", 'its', 'it is', 'this is', "i'm", 'i am', "(?:my |the )?name(?:'s| is)", '(?:you (?:can|may|could) |they |people |everyone |everybody |my friends )?calls? me',
  ].join('|')})(?:[,.!\\s]+|$)`,
  'i',
);
const LEAD_OUT = /\s+(?:here|speaking|is my name|is the name|is what (?:they|people|everyone|everybody|my friends) calls? me)$/i;
/** Where the first thing somebody said ends, and the next begins. */
const NEXT_THING = /[.,!;]+(?:\s|$)|\s(?:and|but)\s/i;
const NAME = "[\\p{L}][\\p{L}'’-]*";
const PROPER_NAME = "\\p{Lu}[\\p{L}'’-]*";
const SAID_NAME = new RegExp(`\\b(my name(?:'s| is)|call me|i(?:'m| am) called|the name(?:'s| is))\\s+(${NAME})(\\s+${PROPER_NAME})?`, 'iu');
const I_AM = new RegExp(`\\b(?:I'm|I’m|I am)\\s+(${PROPER_NAME}(?:\\s+${PROPER_NAME})?)(?=\\s*(?:[.,!;]|$)|\\s+(?:and|but|from|by|nice)\\b)`, 'u');

const capital = (word: string): string => (/\p{Lu}/u.test(word) ? word : word.replace(/(^|[-'’])(\p{L})/gu, (_, before: string, letter: string) => before + letter.toUpperCase()));
const tidyName = (words: string): string => words.trim().split(/\s+/).map(capital).join(' ').slice(0, MAX_NAME);
const isIn = (words: string, set: ReadonlySet<string>): boolean => words.toLowerCase().split(/\s+/).some((w) => set.has(w));
const couldBeName = (words: string): boolean => !isIn(words, NEVER) && !isIn(words, SELDOM) && !words.split(/\s+/).some((w) => DOING.test(w));

export interface Asked {
  /** Whether Mossback has just asked for a name. */
  readonly asked?: boolean;
  /** What they are called already, if they have said. */
  readonly known?: string | null;
  /** Whether a word on its own plainly means something else, such as a wish. */
  readonly means?: (words: string) => boolean;
}

export const isAlsoName = (text: string): boolean => ALSO_NAMES.test(text.trim());

/** Finds a name in what someone said. */
export function nameFrom(text: string, { asked = false, known = null, means = () => false }: Asked = {}): string | null {
  const said = text.match(SAID_NAME);
  // "My name is Avi and..." must not become "Avi And".
  if (said) {
    const [, how, first, second = ''] = said;
    const plainly = !/^call me$/i.test(how);
    if (plainly ? !isIn(first, NEVER) : couldBeName(first)) return tidyName(first + (/\p{Lu}/u.test(second.trim()[0] ?? '') ? second : ''));
  }
  // "I'm Late" should not rename anybody.
  const iAm = known && !asked ? null : text.match(I_AM);
  if (iAm && couldBeName(iAm[1])) return tidyName(iAm[1]);
  return asked ? loneName(text, means) : null;
}

/** A name on its own, which only counts as an answer. */
function loneName(text: string, means: (words: string) => boolean): string | null {
  let rest = text.trim();
  while (LEAD_IN.test(rest)) rest = rest.replace(LEAD_IN, '');
  const bare = rest.split(NEXT_THING)[0].replace(LEAD_OUT, '').replace(/[.!,]+/g, ' ').trim();
  const words = bare.split(/\s+/).filter(Boolean);
  const wordlike = new RegExp(`^${NAME}$`, 'u');
  if (words.length === 0 || words.length > 3 || !words.every((w) => wordlike.test(w))) return null;
  if (!isAlsoName(bare) && (!couldBeName(bare) || means(bare))) return null;
  return tidyName(words.slice(0, 2).join(' '));
}

/** What somebody said apart from their name, so that meeting a Summer does not change the season. */
export const besidesName = (text: string, name: string): string => text.replace(new RegExp(`(^|[^\\p{L}])${name}(?!\\p{L})`, 'iu'), '$1');

export const firstName = (name: string): string => name.split(' ')[0];

export const isName = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= MAX_NAME;
