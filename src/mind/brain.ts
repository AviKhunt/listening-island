import type { FeelingName } from '../creature/feelings';
import type { Wish, World } from '../world/state';
import { CARE_LINES, concernIn, mayBeHeavy, normal, type Concern } from './care';
import { acknowledge, answer, fill, pick, speakOf, topicCalled, topicOf, type Reply, type Setting, type Talk, type Turn } from './dialogue';
import { forgetting, letGo, type Unwanted } from './forgetting';
import type { Gesture, Topic } from './lines';
import type { Meaning } from './meaning';
import { learn, type Book, type Learned, type Memory } from './memory';
import { MOMENTS } from './moments';
import { besidesName, nameFrom } from './names';
import { answerToOffer, isOffered, OFFER } from './offer';
import { promptFor, type Message } from './persona';
import { reckon } from './reckon';
import { SentenceStream, sentencesOf } from './sentences';
import { isDark, isHeavy, isInJest, withoutFigures } from './sore';
import { asks, hear } from './wishes';

/** Everything Mossback has in mind when somebody speaks. */
export interface Mindset {
  readonly book: Book;
  readonly world: World;
  readonly talk: Talk;
  readonly history: readonly Message[];
  readonly chance: () => number;
  readonly now: Date;
  /** Mossback has just asked for a name. */
  readonly asked?: boolean;
  /** The memory whose flower was touched just before. */
  readonly touched?: string | null;
  /** The last thing they said before this. */
  readonly said?: string | null;
  /** What Mossback was in the middle of saying. It is not in `history` yet. */
  readonly saying?: string | null;
}

/** Larger helpers that may or may not have been downloaded. */
export interface Helpers {
  /** A language model that answers in Mossback's voice, a few letters at a time. */
  readonly ponder?: (messages: readonly Message[]) => AsyncIterable<string>;
  /** Finds what comes closest in meaning to what was said. Only somebody who is asking for something can mean a wish. */
  readonly grasp?: (text: string, asking: boolean) => Promise<Meaning>;
}

export interface Thought {
  /** Arrives sentence by sentence, so that speech can start before the thought is finished. */
  readonly sentences: AsyncIterable<string>;
  readonly feeling: FeelingName;
  readonly gesture: Gesture | null;
  readonly wishes: readonly Wish[];
  /** Real help comes first: nothing playful should happen while this is true. */
  readonly care: boolean;
  readonly asksName: boolean;
  /** How much of the conversation has to be let go of. */
  readonly forgot: 'everything' | 'justNow' | null;
  /** It turned out to be about pain, loss or danger, though the words alone did not say so. */
  readonly sore: boolean;
  /** Nothing Mossback knows came close. A language model would have helped here. */
  readonly puzzled: boolean;
  readonly fresh: readonly Memory[];
  readonly book: Book;
  readonly talk: Talk;
}

const MOST_SENTENCES = 3;
/** Up to this many words, a prepared line is sure to fit. Longer remarks deserve a considered answer. */
const SHORT_REMARK = 9;
/** "Hello there, Mossback" is only a greeting. */
const COURTEOUS = 3;
const ASKS_NAME = /\bwhat are you called\?$/i;
export const asksName = (line: string): boolean => ASKS_NAME.test(line);
/** Said out of politeness, along with something that matters more. */
const MANNERS: ReadonlySet<string> = new Set(['greet', 'yes', 'no', 'thanks', 'pardon', 'fondness', 'myname', 'meet']);
const REFUSES = /^(?:no|nope|nah)\b|\b(?:rather not|won't say|not telling|not going to tell|a secret|none of your|anonymous|don't want to (?:say|tell))\b/i;

async function* reciting(text: string): AsyncGenerator<string> {
  yield* sentencesOf(text);
}

async function* pondering(words: AsyncIterable<string>, otherwise: string): AsyncGenerator<string> {
  const stream = new SentenceStream(MOST_SENTENCES);
  let said = 0;
  try {
    for await (const chunk of words) {
      for (const sentence of stream.push(chunk)) {
        said++;
        yield sentence;
      }
      if (stream.full) return;
    }
    for (const sentence of stream.finish()) {
      said++;
      yield sentence;
    }
  } catch (error) {
    console.warn('The language model stopped early, so Mossback used its own words.', error);
  }
  if (said === 0) yield* sentencesOf(otherwise);
}

/** Lines written for exactly this are better than anything a small model makes up, the first time. */
const byHeart = (topic: Topic, text: string, talk: Talk): boolean =>
  topic.sure === true || (text.trim().split(/\s+/).length <= SHORT_REMARK && !talk.used[topic.id]?.length);

/** They missed what was said, and would like to hear it once more. */
const AGAIN =
  /^(?:(?:please|sorry|mossback|what|hm+|oh),? )*(?:(?:can|could|would|will) you )?(?:please )?(?:say|repeat) (?:it|that|this|yourself)(?:,? (?:again|once more|one more time|please))*\W*$|^(?:sorry,? )?come again\W*$|^again(?:,? (?:again|please))*\W*$|^(?:(?:sorry|wait|hm+|oh),? )*what (?:did you|was that you)(?: just)? (?:say|said)\W*$|\bi (?:didn't|did not|couldn't|could not) (?:catch|hear) (?:that|you|it|what you said)\b/;

const LETTING_GO: Readonly<Record<Unwanted, keyof typeof MOMENTS>> = { all: 'forgotAll', name: 'forgotName', last: 'forgotLast', some: 'unsure' };

/** What becomes of a request to forget, apart from the book: what is said, and how much of the conversation goes. */
function partingWith(what: Unwanted, before: Book, after: Book): { readonly line: keyof typeof MOMENTS; readonly forgot: Thought['forgot'] } {
  if (what === 'some') return { line: LETTING_GO.some, forgot: null };
  if (what === 'last' && after.name !== before.name) return { line: LETTING_GO.name, forgot: 'everything' };
  // Whatever was in the book may have been mentioned anywhere.
  if (what !== 'last' || after !== before) return { line: LETTING_GO[what], forgot: 'everything' };
  return { line: before.memories.length > 0 ? 'rooted' : 'forgotLast', forgot: 'justNow' };
}

/** Whether a request to forget is also about what the stars spell, which is often a name. */
function isInStars(what: Unwanted, { book, world, chance, said = null, touched = null }: Mindset, after: Book): boolean {
  if (world.starText === null || what === 'some') return false;
  if (what !== 'last' || after.name !== book.name) return true;
  const asked = said === null || touched !== null ? [] : hear(said, { name: book.name, world, chance }).wishes;
  return asked.some((wish) => wish.kind === 'write' && wish.text !== '');
}

/** Right after asking for a name, one word is an answer, unless it plainly means something else. */
function nameIn(text: string, { book, world, chance, asked }: Mindset): string | null {
  const means = (words: string): boolean => {
    const { wishes, needsName } = hear(words, { name: book.name, world, chance });
    return topicOf(words) !== null || wishes.length > 0 || needsName;
  };
  return nameFrom(text, { asked, known: book.name, means });
}

/** Whether there could be more to something than its words say. A plain wish, a fact, a sum or a courtesy never has to wait for that. */
function isWorthALook(text: string, wishes: readonly Wish[]): boolean {
  if (!/\w/.test(text) || reckon(text) !== null) return false;
  if (wishes.length > 0) return isDark(text);
  const known = topicOf(text);
  // Somebody who asks about the edge may mean more than the edge.
  if (known === null || isHeavy(known) || known.id === 'edge') return true;
  return known.sure !== true && !(MANNERS.has(known.id) && text.trim().split(/\s+/).length <= COURTEOUS);
}

type Think = (reply: Partial<Reply>, more?: Partial<Thought>) => Thought;

/** Somebody has just said who they are. Whatever else they said deserves an answer too. */
function meet(name: string, rest: string, renamed: boolean, setting: Setting, thought: Think): Thought {
  const topic = topicOf(rest);
  const { book, fresh } = learn(setting.book, rest, setting.now.getTime());
  const answers = topic !== null && !MANNERS.has(topic.id);
  const key = renamed ? 'renamed' : answers ? 'met' : fresh.length > 0 ? 'metAndPlanted' : 'named';
  const { line, talk } = pick(`moment:${key}`, MOMENTS[key], setting);
  const more = answers ? speakOf(topic, { ...setting, talk }) : null;
  return thought(
    { text: [fill(line, name), more?.reply.text].filter(Boolean).join(' '), feeling: more?.reply.feeling ?? 'delighted', gesture: 'nod', wishes: [{ kind: 'write', text: name }, ...(more?.reply.wishes ?? [])] },
    { talk: more?.talk ?? talk, book, fresh },
  );
}

/** Nobody can tell from the words how heavy this is. So Mossback offers help, and neither guesses nor leaves it to a language model. */
function wondering(text: string, near: Meaning, setting: Setting, thought: Think): Thought {
  const sore = [topicOf(text), meantBy(near)].find(isHeavy);
  if (sore) {
    const { reply, talk } = speakOf(sore, setting);
    return thought({ ...reply, text: `${reply.text} ${OFFER}` }, { talk, sore: true });
  }
  const { line, talk } = pick('moment:doubt', MOMENTS.doubt, setting);
  return thought({ text: line, feeling: 'tender' }, { talk, sore: true });
}

function granting(wishes: readonly Wish[], setting: Setting, thought: Think): Thought {
  const { reply, talk } = acknowledge(wishes, setting);
  return thought(reply, { talk });
}

/** Works out what to say and do about something the visitor said. */
export async function think(text: string, mind: Mindset, helpers: Helpers): Promise<Thought> {
  const { world, chance, now } = mind;
  const name = nameIn(text, mind);
  const known: Book = name ? { ...mind.book, name } : mind.book;
  const setting: Setting = { book: known, world, talk: mind.talk, chance, now };

  const thought = (reply: Partial<Reply>, more: Partial<Thought> = {}): Thought => ({
    sentences: reciting(reply.text ?? ''), feeling: reply.feeling ?? 'calm', gesture: reply.gesture ?? null, wishes: reply.wishes ?? [],
    care: false, asksName: asksName(reply.text ?? ''), forgot: null, sore: false, puzzled: false, fresh: [], book: known, talk: mind.talk, ...more,
  });
  const moment = (key: keyof typeof MOMENTS, reply: Partial<Reply>): Thought => {
    const { line, talk } = pick(`moment:${key}`, MOMENTS[key], setting);
    return thought({ text: fill(line, known.name), ...reply }, { talk });
  };

  const caring = (concern: Concern): Thought =>
    thought({ text: CARE_LINES[concern].join(' '), feeling: 'tender' }, { care: true, sore: true, book: mind.book });

  const lastSaid = mind.saying ?? mind.history.findLast(({ role }) => role === 'assistant')?.content;
  const concern = concernIn(text);
  const offered = isOffered(mind.history, mind.saying);
  if (concern) return caring(offered ? 'danger' : concern);

  const unwanted = forgetting(text);
  if (unwanted) {
    const book = letGo(unwanted, mind.book, { now: now.getTime(), touched: mind.touched, said: mind.said });
    const { line, forgot } = partingWith(unwanted, mind.book, book);
    return { ...moment(line, { gesture: 'bow', wishes: isInStars(unwanted, mind, book) ? [{ kind: 'write', text: '' }] : [] }), book, forgot };
  }

  if (lastSaid && AGAIN.test(normal(text))) return thought({ text: lastSaid });

  const isNew = name !== null && name !== mind.book.name;
  const rest = isNew ? besidesName(text, name) : text;
  const heard = hear(rest, { name: known.name, world, chance });
  const answered = offered ? answerToOffer(text, heard.wishes.length > 0) : null;
  if (answered === 'yes') return caring('danger');
  if (answered === 'no') return moment('light', { feeling: 'tender', gesture: 'nod' });
  const found = isWorthALook(rest, heard.wishes) ? await nearest(rest, helpers.grasp) : {};
  const near = found ?? {};
  if (near.danger) return caring('unsure');
  if (near.doubt) return wondering(rest, near, setting, thought);
  if (heard.needsName) return moment('asksName', { feeling: 'curious' });
  if (heard.wishes.length > 0) return granting(heard.wishes, setting, thought);
  if (isNew && ![topicOf(rest), meantBy(near)].some(isHeavy) && !mayBeHeavy(rest)) return meet(name, rest, mind.book.name !== null, setting, thought);
  if (mind.asked && REFUSES.test(text)) return moment('nameless', { feeling: 'tender', gesture: 'nod' });

  // A language model does not notice when somebody needs help, so it stays out of what could not be looked at.
  return converse(text, near, mind, setting, found ? helpers.ponder : undefined, thought);
}

/** Ordinary talk: a prepared line, then the language model, then the nearest thing Mossback knows. */
async function converse(
  text: string,
  near: Meaning,
  mind: Mindset,
  setting: Setting,
  ponder: Helpers['ponder'],
  thought: Think,
): Promise<Thought> {
  const isSum = reckon(text) !== null;
  const known = topicOf(text);
  // One word that Mossback has something to say about is not yet what somebody means.
  const isOpen = known === null || (known.light === true && (asks(text) || !MANNERS.has(known.id)));
  // Some words are heavy enough to ask, whatever a small model makes of the sentence and whatever else is in it.
  if (!isSum && ![known, meantBy(near)].some(isHeavy) && mayBeHeavy(text)) return wondering(text, near, setting, thought);
  if (isOpen && near.wish) return granting(hear(near.wish, { name: setting.book.name, world: mind.world, chance: mind.chance }).wishes, setting, thought);
  const meant = isOpen ? meantBy(near) : null;
  // Pain is still pain in other words, and too important to be left to a small model.
  const isPain = isHeavy(meant);
  const topic = isPain ? meant : known;
  const { book, fresh, toldBefore }: Learned = isHeavy(topic) ? { book: setting.book, fresh: [], toldBefore: false } : learn(setting.book, text, mind.now.getTime());
  const from = ({ reply, talk }: Turn): Thought => thought(reply, { talk, book, fresh, sore: isPain });

  const own = topic && !isSum ? speakOf(topic, setting) : answer(text, setting);
  if (isSum || (topic && (isPain || byHeart(topic, text, mind.talk)))) return from(own);
  if (ponder) {
    const messages = promptFor({ book, world: mind.world, history: mind.history, said: text });
    return { ...from(own), sentences: pondering(ponder(messages), own.reply.text) };
  }
  if (topic) return from(own);
  if (fresh.length > 0 || toldBefore) {
    const kind = fresh.length > 0 ? 'planted' : 'toldBefore';
    const { line, talk } = pick(`moment:${kind}`, MOMENTS[kind], setting);
    return thought({ text: line, feeling: 'tender', gesture: 'nod' }, { talk, book, fresh });
  }
  return meant ? from(speakOf(meant, setting)) : { ...from(own), puzzled: true };
}

const meantBy = ({ topic }: Meaning): Topic | null => (topic ? topicCalled(topic) : null);

/** Nothing at all when it should have been known, and could not be. */
async function nearest(text: string, grasp: Helpers['grasp']): Promise<Meaning | null> {
  if (!grasp) return {};
  try {
    const { danger, doubt, ...meaning } = await grasp(text, asks(text));
    const plain = withoutFigures(text);
    // Without its figures of speech, a sentence may be quite harmless.
    const alarm = (danger || doubt) && plain !== normal(text) ? await grasp(plain, false) : { danger, doubt };
    if (alarm.danger) return { danger: true };
    if (meaning.wish && isDark(text)) return { topic: 'sorrow', doubt: alarm.doubt };
    return { ...(isHeavy(meantBy(meaning)) && isInJest(text) ? {} : meaning), doubt: alarm.doubt };
  } catch (error) {
    console.warn('Could not match that by meaning.', error);
    return null;
  }
}

/** Whether something in a longer text sounds like danger by its meaning. That is only a guess, and it is wrong about once in ten harmless sentences. */
export async function mayBeGrave(text: string, grasp: Helpers['grasp']): Promise<boolean> {
  for (const sentence of sentencesOf(text)) if ((await nearest(sentence, grasp))?.danger) return true;
  return false;
}
