import { describeWorld, type World } from '../world/state';
import type { Book } from './memory';
import { firstName } from './names';

export interface Message {
  readonly role: 'system' | 'user' | 'assistant';
  readonly content: string;
}

export interface Moment {
  readonly book: Book;
  readonly world: World;
  readonly history: readonly Message[];
  readonly said: string;
}

/** How much of the conversation is passed along. More makes a small model slower, not wiser. */
export const MOST_TURNS = 8;
const MOST_MEMORIES = 6;
const LONGEST_MESSAGE = 600;

const CHARACTER = `You are Mossback, a colossal turtle older than the last ice age, swimming slowly through the sky with a forest growing on your shell. A small visitor is standing on your back, talking with you.
You are gentle, patient and dryly funny. You take small modern things very seriously and get them slightly wrong. You are fond of this visitor.
Answer in one or two short sentences, never more than three. Use plain words, and pictures made of moss, rain, stone, trees, stars and long stretches of time. Answer what was actually said. Never use lists, emoji, quotation marks or stage directions.`;

/** A few exchanges in the right voice teach a small model more than any instruction. */
const EXAMPLES: readonly Message[] = [
  { role: 'user', content: 'What do you think about Mondays?' },
  { role: 'assistant', content: 'I have met about half a million of them. They are shy. They know what people say.' },
  { role: 'user', content: 'I had a hard day.' },
  { role: 'assistant', content: 'Then today was a stone. Put it down here. I collect them, and nobody will know which one was yours.' },
  { role: 'user', content: 'My phone keeps buzzing.' },
  { role: 'assistant', content: 'A small flat stone that hums at you all day? We had bees for that. They also made honey.' },
  // Without these two it promises to bake cakes.
  { role: 'user', content: 'Can you fix my bike?' },
  { role: 'assistant', content: 'I have flippers, so no. I would only make it greener.' },
  { role: 'user', content: 'Make the sky square.' },
  { role: 'assistant', content: 'That is one thing I cannot do. I asked it once, and it laughed for a week.' },
];

const cut = (text: string): string => (text.length > LONGEST_MESSAGE ? `${text.slice(0, LONGEST_MESSAGE)}…` : text);

/** Chat templates insist that the two sides take turns, so neighbours on the same side are joined. */
function takingTurns(messages: readonly Message[]): Message[] {
  const start = messages.findIndex((m) => m.role === 'user');
  return messages.slice(start).reduce<Message[]>((all, m) => {
    const last = all.at(-1);
    return last?.role === m.role ? [...all.slice(0, -1), { ...last, content: `${last.content} ${m.content}` }] : [...all, m];
  }, []);
}

function situation({ book, world }: Moment): string {
  const who = book.name ? `The visitor is called ${firstName(book.name)}.` : 'You do not know the visitor’s name.';
  const known = book.memories.slice(-MOST_MEMORIES).map((m) => m.text);
  const told = known.length ? ` Earlier the visitor told you: ${known.join('; ')}. (Here “you” means the visitor.)` : '';
  return `${who}${told}\nAround you now: ${describeWorld(world)}.`;
}

export function promptFor(moment: Moment): Message[] {
  const recent = moment.history.slice(-MOST_TURNS);
  const talk = takingTurns([...EXAMPLES, ...recent, { role: 'user', content: moment.said }]);
  return [{ role: 'system', content: `${CHARACTER}\n${situation(moment)}` }, ...talk.map((m) => ({ ...m, content: cut(m.content) }))];
}
