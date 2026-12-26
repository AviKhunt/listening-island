import type { FeelingName } from '../creature/feelings';
import { hourName, MAX_SAPLINGS, type Wish, type World } from '../world/state';
import { normal } from './care';
import { ACKNOWLEDGEMENTS, PUZZLED, REMARKS, TOPICS, type Gesture, type Topic } from './lines';
import type { Book } from './memory';
import { firstName } from './names';
import { reckon } from './reckon';
import { isPainful } from './sore';

/** Which lines have been said lately, so that none come round too soon. */
export interface Talk {
  readonly used: Readonly<Record<string, readonly number[]>>;
}

export const freshTalk: Talk = { used: {} };

export interface Setting {
  readonly book: Book;
  readonly world: World;
  readonly talk: Talk;
  readonly chance: () => number;
  readonly now: Date;
}

export interface Reply {
  readonly text: string;
  readonly feeling: FeelingName;
  readonly gesture: Gesture | null;
  readonly wishes: readonly Wish[];
}

export interface Turn {
  readonly reply: Reply;
  readonly talk: Talk;
}

/** Puts the name in, or closes the gap neatly when there is none. */
export const fill = (line: string, name: string | null): string => (name ? line.replace(/\{name\}/g, firstName(name)) : line.replace(/, \{name\}/g, ''));

export const topicCalled = (name: string): Topic | null => TOPICS.find(({ id }) => id === name) ?? null;

/** What something is about. When it hurts, that matters more than whatever it happened to. */
export function topicOf(text: string): Topic | null {
  const said = normal(text);
  const topic = TOPICS.find(({ heard }) => heard.test(said)) ?? null;
  return (topic === null || topic.light) && isPainful(said) ? topicCalled('sorrow') : topic;
}

/** Takes a line from a set, going through all of them before any comes round again. */
export function pick(set: string, lines: readonly string[], { talk, chance }: Setting): { readonly line: string; readonly talk: Talk } {
  const used = talk.used[set] ?? [];
  const started = used.length >= lines.length ? used.slice(-1).filter(() => lines.length > 1) : used;
  const fresh = lines.map((_, i) => i).filter((i) => !started.includes(i));
  const index = fresh[Math.floor(chance() * fresh.length)] ?? 0;
  return { line: lines[index], talk: { used: { ...talk.used, [set]: [...started, index] } } };
}

const LARGE = 1000;

function saySum(sum: number): string {
  const number = Math.abs(sum) >= LARGE ? sum.toLocaleString('en-US') : String(sum);
  return `${number}. I counted it in ferns, so you may want to check it.`;
}

function sayTime(now: Date): string {
  const clock = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return `By your little clocks, ${clock} on a ${now.toLocaleDateString('en-US', { weekday: 'long' })}. By mine, some time after the ice.`;
}

function sayName({ book }: Setting): string {
  return book.name
    ? `${firstName(book.name)}. I had the stars write it down, in case.`
    : 'You have not told me yet. I have been wondering, politely. What are you called?';
}

function sayMemories({ book, chance }: Setting): string {
  const { name, memories } = book;
  if (!name && memories.length === 0) return 'Not yet. We have only just begun. Tell me something, and I will plant it.';
  const known = name ? `You are ${firstName(name)}.` : 'I do not know your name yet.';
  if (memories.length === 0) return `${known} You said hello, and I woke up. I would like to know the rest.`;
  const start = Math.floor(chance() * memories.length);
  const told = [0, 1].map((k) => memories[(start + k) % memories.length].text);
  const both = memories.length > 1 ? `${told[0]}, and ${told[1]}` : told[0];
  return `${known} You told me that ${both}. I planted it just over there.`;
}

const SPECIAL: Readonly<Record<string, (s: Setting) => string>> = { recall: sayMemories, myname: sayName, clock: (s) => sayTime(s.now) };

/** Leaves out anything that is already happening. */
const stillWanted = (wishes: readonly Wish[], world: World): Wish[] => wishes.filter((w) => w.kind !== 'summon' || world.wonders[w.wonder] !== w.on);

export function speakOf(topic: Topic, setting: Setting): Turn {
  const { book, world, talk } = setting;
  const dress = (text: string): Reply => ({ text, feeling: topic.feeling, gesture: topic.gesture ?? null, wishes: stillWanted(topic.wishes ?? [], world) });
  const special = SPECIAL[topic.id];
  if (special) return { reply: dress(special(setting)), talk };
  const picked = pick(topic.id, topic.lines, setting);
  return { reply: dress(fill(picked.line, book.name)), talk: picked.talk };
}

const PLAIN_WORDS = new Set('thing things about that this with from have been just really very some what your time today people person little better other same whole first last next good best right wrong strange weird huge tiny small great'.split(' '));
const SOMEBODY = /\b(?:he|she|they|him|her|them|his|their|some(?:body|one)|mother|mom|mommy|mum|mummy|father|dad|daddy|brother|sister|son|daughter|wife|husband|partner|(?:boy|girl)?friend|family|baby|child|children|kids?|doctor|boss|teacher|neighbou?r)\b/;
/** From this many words on, somebody is telling a story. */
const A_STORY = 10;

/** A noun worth wondering about: "I bought a kayak" gives "kayak". In a story, or where somebody else comes in, a single word would miss the point. */
function thingIn(text: string): string | null {
  const said = normal(text);
  if (SOMEBODY.test(said) || said.split(/\s+/).length >= A_STORY) return null;
  const found = [...said.matchAll(/\b(?:my|the|an?|new|this|that) ([a-z]{4,14})\b(?! [a-z]+ing\b)/g)].map((m) => m[1]).filter((w) => !PLAIN_WORDS.has(w) && !/(?:ly|ing|ed|er|est|ful|ous|ive|s)$/.test(w));
  return found.at(-1) ?? null;
}

function puzzle(text: string, setting: Setting): Turn {
  const asking = /\?\s*$|^(?:who|what|why|how|when|where|which|is|are|do|does|can|could|would|will)\b/.test(normal(text));
  const thing = thingIn(text);
  const kind = asking ? 'question' : thing ? 'thing' : 'statement';
  const { line, talk } = pick(`puzzled:${kind}`, PUZZLED[kind], setting);
  const said = line.replace('{thing}', thing ?? '').replace(/\b(A|a) (?=[aeiou])/g, (_, a: string) => `${a}n `);
  return { reply: { text: said, feeling: asking ? 'thinking' : 'curious', gesture: null, wishes: [] }, talk };
}

export function answer(text: string, setting: Setting): Turn {
  const sum = reckon(text);
  if (sum !== null) return { reply: { text: saySum(sum), feeling: 'thinking', gesture: null, wishes: [] }, talk: setting.talk };
  const topic = topicOf(text);
  return topic ? speakOf(topic, setting) : puzzle(text, setting);
}

const DAY_PARTS: Readonly<Record<string, string>> = { 'deep night': 'night', night: 'night', dawn: 'dawn', 'golden evening': 'dusk', dusk: 'dusk' };

export function acknowledgementKey(wish: Wish): string {
  switch (wish.kind) {
    case 'weather':
      return `weather:${wish.weather}`;
    case 'season':
      return `season:${wish.season}`;
    case 'summon':
      return wish.on ? `summon:${wish.wonder}` : 'dismiss';
    case 'travel':
      return `travel:${wish.realm}`;
    case 'view':
      return `view:${wish.view}`;
    case 'visit':
      return `visit:${wish.place}`;
    case 'time':
      return `time:${DAY_PARTS[hourName(wish.hour)] ?? 'day'}`;
    case 'write':
      return wish.text ? 'write' : 'write:none';
    default:
      return wish.kind;
  }
}

const WISH_FEELINGS: Partial<Record<Wish['kind'], FeelingName>> = { summon: 'delighted', write: 'tender', grow: 'tender', sing: 'calm', travel: 'curious', visit: 'curious', calm: 'calm' };

/** One remark is enough, however many wishes came at once. */
export function acknowledge(wishes: readonly Wish[], setting: Setting): Turn {
  const [wish] = wishes;
  const full = wish.kind === 'grow' && setting.world.saplings >= MAX_SAPLINGS;
  const key = full ? 'grow:full' : acknowledgementKey(wish);
  const { line, talk } = pick(key, ACKNOWLEDGEMENTS[key], setting);
  return { reply: { text: fill(line, setting.book.name), feeling: WISH_FEELINGS[wish.kind] ?? 'calm', gesture: 'nod', wishes }, talk };
}

export function idleRemark(setting: Setting): Turn {
  const { line, talk } = pick('remarks', REMARKS, setting);
  return { reply: { text: line, feeling: 'calm', gesture: null, wishes: [] }, talk };
}
