import { normal } from './care';
import type { Message } from './persona';

/** Said when something could be small or very heavy. After it, a "yes" is a call for help. */
export const OFFER = 'If it is more than you can carry, say so, and I will tell you who can help.';

/** Whether help has been offered since the visitor last spoke. Whatever else Mossback says in between does not take it back. */
export function isOffered(history: readonly Message[], saying: string | null = null): boolean {
  const since = history.slice(history.findLastIndex(({ role }) => role === 'user') + 1).map(({ content }) => content);
  return [...since, saying ?? ''].some((line) => line.endsWith(OFFER));
}

const anyOf = (...sources: readonly string[]): RegExp => new RegExp(`\\b(?:${sources.join('|')})\\b`);
/** Pieces that can be taken out of a sentence one by one. The longer of two comes first. */
const pieces = (...sources: readonly string[]): RegExp => new RegExp(anyOf(...sources).source, 'g');

const NOT = "(?:not|\\w+n'?t)";
const IT_IS = "(?:(?:it|that|this|he|she|everything)(?:'?s| is| was)|(?:we|they)(?:'re| are)|i(?:'?m| am| was))";
const ANYBODY = '(?:some ?(?:body|one)|any(?:body|one)|a (?:real )?person)';
/** The one in trouble may be somebody else. "My sister's birthday" is not about her. */
const CLOSE = "(?:a|my) (?:\\w+ )?(?:friend|brother|sister|mom|mum|mother|dad|father|son|daughter|child|kid|baby|wife|husband|partner|boyfriend|girlfriend|cousin|classmate|neighbou?r|family)(?!'s)";

/** Around an answer, without being one. */
const AROUND = pieces('um+', 'uh+', 'hm+', 'oh', 'well', 'honestly', 'actually', 'really', 'and', 'but', 'so', 'lol', '(?:ha)+', 'thanks', 'thank you', 'any ?more', 'mossback');

/** Takes the offer when nothing else is said. In doubt it does, because a telephone number too many harms nobody. */
const YES = pieces(
  'uh huh', 'mhm', 'yes', 'yeah', 'yea', 'yep', 'yup', 'okay', 'ok', 'sure', 'true', 'right', 'correct', 'exactly', 'absolutely', 'definitely', 'totally', 'of course', 'please',
  '(?:way |much |far )?(?:very|too) heavy', 'very much', 'very', 'heavy', 'so much', 'a (?:little bit|little|bit|lot)', 'maybe', 'perhaps', 'probably', 'possibly', 'kinda', 'sorta', '(?:kind|sort) of', 'everything',
  'sometimes', 'often', 'always', 'all the time', 'every (?:day|night)',
  'it (?:really )?(?:might|may|could) be', "it(?:'?s| (?:(?:really|(?:kind|sort) of|kinda) )?(?:is|was|does|has|might))",
  "i (?:really )?(?:do not|don'?t) (?:really |even )?know", "i (?:really |just )?can(?:'?t| ?not)", "i(?:'d| would) like (?:that|to(?: know)?)", 'i (?:think|guess|suppose)', 'i (?:really )?(?:do|am|would)',
  "(?:i'?m )?not (?:(?:really|so|too|quite|entirely|at all) )?sure", 'no idea',
  'help', '(?:like )?who(?: is (?:it|that)| are they)?', 'where', 'how(?: can they help)?', '(?:(?:can|could|will|would) you )?tell me(?: who| more| how| where)?', '(?:can|could|will|would) you(?: help)?', 'say so', 'that (?:would|could|might) (?:help|be (?:good|great|kind|lovely|nice|helpful))',
);
/** A yes that is only polite when something else follows, as in "Yes, I am fine". */
const POLITELY = pieces('yes', 'yeah', 'yea', 'yep', 'yup', 'okay', 'ok', 'please');

const SMALL = '(?:nothing(?: (?:heavy|much|bad|serious|important|special|big))?|fine|light|small|a small (?:one|thing)|a joke|joking|kidding|teasing|a (?:game|song|film|movie|book|dream))';
const NO = pieces(
  "(?:do not|don'?t)(?: worry(?: about (?:it|that|me|him|her|them))?)?", 'no (?:worries|problem)', 'nope', 'nah', 'no', 'never ?mind', 'not (?:really|at all)',
  `(?:${IT_IS} )?not (?:(?:that|so|too|very|really) )*(?:heavy|bad|serious|much|important|big)`,
  `${IT_IS} (?:(?:only|just|all|really|quite|perfectly|totally) )*(?:${SMALL}|okay|ok|good|all ?right)`, `${IT_IS} not(?: (?:(?:that|so|too|very|really) )*(?:scared|afraid|frightened|tired|exhausted|lost|sad|upset|crying|hurt|struggling|desperate|drowning|unsafe|in (?:any )?(?:danger|trouble)))?`,
  `(?:(?:only|just) )*${SMALL}`, 'all good',
  "i(?:'?ll| will) be (?:fine|okay|ok|good|all ?right)", '(?:of course|absolutely|definitely|certainly|probably) not', 'i can (?:carry|handle|manage)(?: it| this| that)?', "i (?:do not|don'?t) need (?:any )?(?:help|that|it|anything)",
);

/** Asks for help whatever else is said, as in "No, it is worse" or "Please make it stop". */
const CALLS = anyOf(
  'help me(?! (?:make|write|build|find|plant|get to)\\b| with (?!(?:this|it|that)\\b))', 'make it (?:all )?stop',
  `(?:^|i )(?:(?:really|just|do|might|may|probably|would|also) )*(?:need|want|could use) (?:to talk|${ANYBODY}|(?:some )?help)`, `(?:talk to|speak to|call|phone|text|reach) ${ANYBODY}`,
  '(?:what|which|the|a|phone) numbers?(?! of)', 'numbers? please', '(?:where|how) (?:can|could|should|would|do) i (?:call|phone|reach|get)',
  `(?:it|this|that)(?:'?s| is) (?:about |for )?${CLOSE}`, `not me\\W+(?:but |it'?s |it is )?${CLOSE}`, `but ${CLOSE} (?:is|isn'?t|does|needs|might|can|cannot|can'?t)`,
  "(?:can'?t|can ?not|don'?t want to|do not want to|rather not) (?:talk|speak|think) about (?:it|this|that)", "i(?:'?m| am| feel) (?:(?!not\\b)\\w+ )?(?:struggling|falling apart|breaking down|desperate|scared|afraid|frightened|terrified|unsafe|tired(?! of (?!(?:everything|it|this|that|life|living|trying|fighting|feeling|being|pretending|all)\\b))|exhausted|lost(?=\\W*$|,? (?:and|but|without|inside|in life|right now|i)\\b)|drowning)", "can(?:'?t| ?not) stop crying", "(?:(?:won'?t|will not) (?:ever )?|never )(?:be|gets?) (?:okay|ok|all ?right|better|easier)", 'crushing me',
  "can(?:'?t| ?not) (?:really |even )?(?:carry|cope|manage|go on|(?:do|take|handle|bear|stand) (?:it|this|that|any ?more|much))",
  'who (?:can|could|should|would|do) (?:help(?! (?:me |us )?with (?!(?:this|it|that)\\b))|i (?:call|talk|speak|tell|ask|turn|go|write|text))', 'nothing helps', '(?:nobody|no ?one) (?:can|could|would|will) (?:help|care|understand|listen|believe)',
  "(?:it|this|that)(?: (?:only|just|always|all))*(?:'?s| is| was| feels| gets| got| has) (?:\\w+ ){0,3}(?:worse|heavier)", '^(?:no\\W+)?(?:much |far |even )*(?:worse|heavier)',
  'not (?:(?:really|so|very|too|quite|all|feeling|doing|entirely) )*(?:okay|ok|fine|good|great|well|all ?right|light|small|safe)',
);
const HARD = '(?:heavy|hard|bad|awful|terrible|horrible|unbearable|too much)';
/** "It is bad" is about them. "It is a bad joke" is about a joke, and "It is heavy rain I want" about the sky. */
const NO_THING_AFTER = '(?=\\W*$|[^\\w\\s]| (?:for|to|and|but|because|since|now|right|today|tonight|sometimes|every|when|at|lately|these|i|with|without|here|really|all|most)\\b)';
const IS_HARD = anyOf(
  `(?:it|this|that)(?:'?s| is| was| feels| gets| has been| really is) (?:\\w+ ){0,3}${HARD}${NO_THING_AFTER}`, `too much${NO_THING_AFTER}`, 'more than i can',
  '(?:^|(?:it|this|that|everything|all|still|really|just|heart|head|chest|life) )hurts',
);
const IS_NOT_HARD = anyOf(`${NOT} (?:\\w+ ){0,2}(?:${HARD}|more than)`);
const AGREES = /^\W*(?:yes|yeah|yea|yep|yup)\b/;
const YES_PLEASE = /^\W*(?:yes|yeah|yea|yep|yup),? please\b/;
const IN_JEST = anyOf('jok(?:e|ing)', 'kidding', 'teasing');

const without = (said: string, ...parts: readonly RegExp[]): string => parts.reduce((rest, part) => rest.replace(part, ' '), said);
/** Whether something is said in these pieces, and nothing beside them. */
const isAll = (said: string, piece: RegExp, ...beside: readonly RegExp[]): boolean => without(said, piece) !== said && !/\w/.test(without(said, piece, ...beside, AROUND));

/** What somebody means who has just been offered help. Nothing, if they talk about something else, such as a wish for the sky. */
export function answerToOffer(text: string, holdsWish: boolean): 'yes' | 'no' | null {
  const said = normal(text);
  if (CALLS.test(said)) return 'yes';
  if (holdsWish) return YES_PLEASE.test(said) ? 'yes' : null;
  if (isAll(said, NO, POLITELY)) return 'no';
  if (isAll(said, YES, NO)) return 'yes';
  if (IS_HARD.test(said) && !IS_NOT_HARD.test(said)) return 'yes';
  return AGREES.test(without(said, AROUND)) && !IN_JEST.test(said) ? 'yes' : null;
}
