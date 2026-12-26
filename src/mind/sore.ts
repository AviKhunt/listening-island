import { isCruelToSelf, needsCare, normal } from './care';
import { TOPICS, type Topic } from './lines';
import { BREAKABLE, DARK, HARMLESS } from './signs';

/** Topics that are answered gently. Growing a flower out of them would be cheerful in the wrong place. */
const HEAVY: ReadonlySet<string> = new Set(['unkind', 'grief', 'unwell', 'alone', 'sorrow', 'worry']);
const HEAVY_WORDS = TOPICS.filter(({ id }) => HEAVY.has(id)).map(({ heard }) => heard);

const SOMEONE_CLOSE = '(?:mom|mum|mother|dad|father|parents?|brother|sister|son|daughter|baby|child|kids?|wife|husband|partner|(?:boy|girl)?friend|uncle|aunt\\w*|cousin|grand\\w+|cat|dog|pet)';

const PET = '(?:dog|cat|pet|puppy|kitten|rabbit|bunny|horse|pony|hamster|guinea pig|bird|parrot)s?';
const PRONOUN = '(?:he|she|they|him|her|them)';
/** What follows a death, as in "she passed on in March". Nobody dies in "she passed on the recipe". */
const WHEN = "(?=$|[^\\w' ]| (?:yesterday|today|tonight|tomorrow|last|early|earlier|recently|suddenly|peacefully|when|while|before|after|during|in|at|on|and|but|because|this (?:morning|afternoon|evening|week|weekend|month|year|spring|summer|autumn|fall|winter)|(?:\\w+ ){1,4}ago)\\b)";

/** Pain, loss and danger, in the words people use for them. */
const SORE = new RegExp(`\\b(?:${[
  // Death
  'dead|die[ds]?|dying|deaths?|deceased|passed (?:out|away)|kill(?:ing|ed)|murdered|funerals?|buried|burial|cremat\\w+|widow\\w*|orphan\\w*|griev\\w+|grief|mourn(?:s|ed|ing)?',
  `lost (?:my|our|his|her|their) (?:\\w+ )?${SOMEONE_CLOSE}|lost my (?:mind|temper|way|hope|faith)`,
  `(?!(?:i|we|you|is|are|was|were|be|been|being|get|gets|got|gotten|getting) )[\\w']+ passed on${WHEN}`,
  // A pet that is put down, but not a phone or a sleepy baby
  `put(?:ting)? (?:\\w+ ){0,3}${PET} (?:to sleep|down${WHEN})|to put (?:\\w+ ){0,3}${PET} down|to put ${PRONOUN} (?:down(?! for\\b)|to sleep)`,
  `(?:${PET}|${PRONOUN}) (?:\\w+ ){0,3}(?:is|are|was|were|be|been|being|get|got) put (?:down|to sleep)|(?:have|had|having|get|got|getting) (?:${PRONOUN}|(?:\\w+ ){0,3}${PET}) put (?:down|to sleep)`,
  // Illness
  'sick|ill|illness\\w*|unwell|(?:head|tooth|stomach|tummy|belly|back|heart|ear)?aches?|aching|migraines?|pain(?:s|ed|ful\\w*|killers?)?|pounding|hurts?|hurting|cancer|tumou?rs?|leuka?emia|lymphoma|chemo\\w*|diseases?|diagnos\\w+|fever|flu|covid|surgery|hospital(?:s|i[sz]ed)?|hospice|ambulance|emergency room|intensive care|coma',
  '(?:had|having|has had|suffered) an? (?:mini )?(?:stroke|heart attack)|seizures?|epilep\\w+|dementia|alzheimer\\w*|parkinson\\w*|diabet\\w+|hiv|injur\\w+|wound(?:s|ed)?|bleeding|miscarr\\w+|stillb\\w+|abortion|infertil\\w+',
  // What cannot be seen
  "depress\\w*|anxi\\w+|panic attacks?|traum\\w+|ptsd|bipolar|schizo\\w+|anorexi\\w*|bulimi\\w*|eating disorder|psychiatr\\w+|antidepressants?|my therapist|in therapy|cried|crying|addict\\w*|relaps\\w+|rehab|alcoholi\\w+|overdos\\w+",
  // What people do to each other
  'divorc\\w+|(?:broke|breaking|broken|split) up|cheat(?:ed|ing|s) on|dumped me|broken? into (?:my|our)|left me(?! (?:an?|the|some|my|his|her|their|with)\\b)|abus\\w+|assault\\w*|rape[ds]?|raping|rapist|molest\\w*|harass\\w*|stalk(?:ed|ers?|ing)|bull(?:y|ies|ied|ying)|threat\\w*|robbed|mugged|kidnap\\w*|violen(?:t|ce)',
  'hate (?:you|him|her|them|people|every\\w+|life|being|that|this|it|my)',
  // Danger and trouble
  '(?:car|bike|motorcycle|bad) (?:accident|crash)|(?:in|was in|had) an accident|in danger|unsafe|(?:got|was|were|been) (?:shot|stabbed|attacked|arrested|evicted)|(?:in|to) (?:jail|prison)|homeless\\w*|bankrupt\\w*|in debt|refugees?|run over|(?:the|a|this) war(?! (?:movies?|films?|games?|stor(?:y|ies)|room)\\b)',
].join('|')})\\b`);

export const isHeavy = (topic: Topic | null): boolean => topic !== null && HEAVY.has(topic.id);

/** Whether something is about pain, loss or danger, which nobody should find written down. */
export function isSore(text: string): boolean {
  const said = normal(text);
  return SORE.test(said) || isCruelToSelf(said) || needsCare(said) || HEAVY_WORDS.some((heard) => heard.test(said));
}

/** Figures of speech, and things that can be mended. */
const FIGURES = [
  'dying (?:to|for|of (?:laughter|curiosity|boredom|heat))|to die for|died? (?:of|from) (?:laughter|laughing|curiosity|boredom|embarrassment)',
  `${BREAKABLE}(?:'s)?(?: (?:is|has|was|just|almost|nearly|got|completely))* (?:dead|died|dying|hurt|killed)`,
  'kill(?:ed|ing) (?:it|time)|dead (?:end|sea|serious|quiet|tired|leaf|leaves|trees?|wood|pixels?)|buried (?:treasure|in (?:snow|work|sand|paper\\w*))',
  'pain in the \\w+|(?:would|could) die for|(?:heat|cold|sun|humidity|suspense|traffic|boredom|wait(?:ing)?|homework) is killing me',
];
const JEST = new RegExp(`\\b(?:${FIGURES.join('|')})\\b`, 'g');
/** The same words, meant lightly. */
const LIGHTLY = new RegExp(`\\b(?:${[...FIGURES, '(?:sick|ill) of|hate'].join('|')})\\b`, 'g');
/** A question about the world, in which people say nothing about themselves. */
const WONDERING = /^(?:(?:so|and|but|hey|mossback|ok|okay),? )*(?:do|did|does|have|has|are|were|is|was|can|could|will|would|what|who|where|how|why|when|which)\b(?!.*\b(?:i|i'm|my|me|we|our|us)\b)/;

/** Whether somebody is speaking of pain, whatever else they mention. */
export function isPainful(text: string): boolean {
  const said = normal(text);
  return !WONDERING.test(said) && isSore(said.replace(HARMLESS, ' ').replace(LIGHTLY, ' '));
}

/** What is left of a sentence without the phrases that only sound bad. */
export const withoutFigures = (text: string): string => normal(normal(text).replace(HARMLESS, ' ').replace(JEST, ' '));

/** Whether pain was only a figure of speech, and nothing else in the sentence hurts. */
export function isInJest(text: string): boolean {
  const said = normal(text);
  return said.replace(JEST, ' ') !== said && !isPainful(text);
}

/** Whether it sounds too dark for a trick in the sky that was only guessed. */
export const isDark = (text: string): boolean => DARK.test(normal(text).replace(HARMLESS, ' ').replace(LIGHTLY, ' '));
