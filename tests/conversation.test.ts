import { describe, expect, test, vi } from 'vitest';
import { Conversation, type Company } from '../src/app/conversation';
import { sayQuietly } from '../src/app/silence';
import { Timeline } from '../src/app/timeline';
import type { Helpers } from '../src/mind/brain';
import type { Meaning } from '../src/mind/meaning';
import { emptyBook, learn, type Book } from '../src/mind/memory';
import type { Message } from '../src/mind/persona';
import { applyAll, initialWorld, type World } from '../src/world/state';

const company = (start: Partial<Book> = {}, helpers: Helpers = {}) => {
  let book: Book = { ...emptyBook, ...start };
  let world: World = initialWorld;
  const said: string[] = [];
  const c: Company = {
    book: () => book, world: () => world, helpers: () => helpers, keep: vi.fn((b: Book) => { book = b; }), grant: vi.fn((w) => { world = applyAll(world, w); }),
    feel: vi.fn(), act: vi.fn(), sing: vi.fn(async () => undefined), showVisitor: vi.fn(), quiet: vi.fn(), offerHelp: vi.fn(), puzzled: vi.fn(), forgotten: vi.fn(), noted: vi.fn(),
    say: async (sentences) => { const all: string[] = []; for await (const s of sentences) all.push(s); said.push(all.join(' ')); return all.join(' '); },
  };
  return { c, said, book: () => book, world: () => world };
};

/** Keeps talking until it is told that it has finished, or only does so the first few times. */
const unhurried = (c: Company, times = Infinity) => {
  const talking: (() => void)[] = [];
  const say: Company['say'] = async (sentences) => {
    const said = await c.say(sentences);
    if (talking.length >= times) return said;
    await new Promise<void>((resolve) => { talking.push(resolve); });
    return said;
  };
  return { slow: { ...c, say }, talking, finish: () => talking.forEach((done) => done()) };
};

/** A language model that shows what it was told. */
const listener = () => {
  const heard: string[] = [];
  const ponder = (messages: readonly Message[]) => {
    heard.push(messages.map((m) => m.content).join('\n'));
    return (async function* () { yield 'The pines agree with you.'; })();
  };
  return { heard, helpers: { ponder } };
};

describe('what was said', () => {
  const lastNoted = ({ noted }: Company): readonly Message[] => vi.mocked(noted).mock.lastCall?.[0] ?? [];

  test('can be read again, line by line', async () => {
    const { c } = company({ name: 'Avi', visits: 3 });
    const talk = new Conversation(c);
    await talk.greet();
    await talk.hear('make it snow');
    expect(lastNoted(c).map((m) => m.role)).toEqual(['assistant', 'user', 'assistant']);
    expect(lastNoted(c)[1].content).toBe('make it snow');
  });

  test('does not hold what was only said to somebody who practices', async () => {
    const { c, said } = company({ name: 'Avi' });
    const talk = new Conversation(c);
    await talk.hear('make it snow');
    const before = lastNoted(c);
    await talk.tell('Tell me about yourself.');
    expect(said.at(-1)).toBe('Tell me about yourself.');
    expect(lastNoted(c)).toEqual(before);
    expect(talk.talking).toBe(false);
  });

  test('goes on from the last visit', async () => {
    const { heard, helpers } = listener();
    const { c } = company({ name: 'Avi' }, helpers);
    const talk = new Conversation(c, [{ role: 'user', content: 'I am building a boat' }, { role: 'assistant', content: 'Boats are brave.' }]);
    await talk.hear('what should we talk about next, do you think, on such a morning');
    expect(heard[0]).toContain('I am building a boat');
    expect(lastNoted(c)[0].content).toBe('I am building a boat');
  });

  test('stays in the order it was said in, even if the first answer took longer', async () => {
    const { c } = company({ name: 'Avi' });
    const { slow, talking, finish } = unhurried(c, 1);
    const talk = new Conversation(slow, [{ role: 'user', content: 'hello again' }]);
    const first = talk.hear('make it snow');
    await vi.waitFor(() => expect(talking).toHaveLength(1));
    await talk.hear('make it night');
    finish();
    await first;
    expect(lastNoted(c).filter(({ role }) => role === 'user').map(({ content }) => content)).toEqual(['hello again', 'make it snow', 'make it night']);
  });

  test('is gone everywhere once it is forgotten', async () => {
    const { c } = company({ name: 'Avi' });
    const talk = new Conversation(c);
    await talk.hear('make it snow');
    talk.forget();
    expect(c.forgotten).toHaveBeenLastCalledWith([]);
  });
});

describe('a conversation that is open in two tabs', () => {
  const THERE: readonly Message[] = [{ role: 'user', content: 'I am building a boat' }, { role: 'assistant', content: 'Boats are brave.' }];

  test('goes on here with what was said there, and nothing of it is lost', async () => {
    const { heard, helpers } = listener();
    const { c } = company({ name: 'Avi' }, helpers);
    const talk = new Conversation(c);
    talk.follow(THERE);
    expect(c.noted, 'the other tab has kept it already').not.toHaveBeenCalled();
    await talk.hear('what should we talk about next, do you think, on such a morning');
    expect(heard[0]).toContain('I am building a boat');
    expect(vi.mocked(c.noted).mock.lastCall?.[0]).toHaveLength(4);
  });

  test('something forgotten there does not come back with an answer that was on its way here', async () => {
    const { c } = company({ name: 'Avi' });
    const { slow, talking, finish } = unhurried(c);
    const talk = new Conversation(slow, [...THERE, { role: 'user', content: 'The key is under the blue stone' }]);
    const unfinished = talk.hear('do you remember the blue stone?');
    await vi.waitFor(() => expect(talking).toHaveLength(1));
    talk.letGo(THERE);
    finish();
    await unfinished;
    expect(c.noted).not.toHaveBeenCalled();
    expect(c.forgotten, 'the other tab has told everybody already').not.toHaveBeenCalled();
    const next = talk.hear('make it snow');
    await vi.waitFor(() => expect(talking).toHaveLength(2));
    finish();
    await next;
    expect(vi.mocked(c.noted).mock.lastCall?.[0].map((line) => line.content)).not.toContain('The key is under the blue stone');
  });
});

describe('a conversation', () => {
  test('asks a stranger’s name, remembers it, and writes it in the stars', async () => {
    const { c, said, book, world } = company();
    const talk = new Conversation(c);
    await talk.greet();
    expect(said[0]).toContain('called');
    await talk.hear('Avi');
    expect(book().name).toBe('Avi');
    expect(world().starText).toBe('Avi');
  });

  test('greets a friend by name without asking again', async () => {
    const { c, said } = company({ name: 'Avi', visits: 3 });
    await new Conversation(c).greet();
    expect(said[0]).toContain('Avi');
    expect(said[0]).not.toContain('called');
  });

  test('knows it is waiting for a name whenever it has asked for one', async () => {
    const { c, book } = company();
    const talk = new Conversation(c);
    await talk.hear('do you know my name');
    expect(talk.waitingForName).toBe(true);
    await talk.hear('Avi');
    expect(book().name).toBe('Avi');
    expect(talk.waitingForName).toBe(false);
  });

  test('says when it had no good answer', async () => {
    const { c } = company({ name: 'Avi' });
    const talk = new Conversation(c);
    await talk.hear('hello');
    expect(c.puzzled).not.toHaveBeenCalled();
    await talk.hear('the quarterly spreadsheet needs a pivot');
    expect(c.puzzled).toHaveBeenCalledTimes(1);
  });

  test('sings after agreeing to', async () => {
    const { c } = company({ name: 'Avi' });
    await new Conversation(c).hear('sing for me');
    expect(c.sing).toHaveBeenCalledTimes(1);
  });

  test('offers real help when it matters, and changes nothing else', async () => {
    const { c, said } = company({ name: 'Avi' });
    await new Conversation(c).hear('I want to end my life');
    expect(c.offerHelp).toHaveBeenCalled();
    expect(c.grant).not.toHaveBeenCalled();
    expect(said[0]).toContain('988');
  });

  test('an offer of help can be taken while it is still being spoken', async () => {
    const { c, said } = company({ name: 'Avi' });
    const { slow, talking, finish } = unhurried(c, 1);
    const talk = new Conversation(slow);
    const first = talk.hear('my brother screams every night');
    await vi.waitFor(() => expect(talking).toHaveLength(1));
    await talk.hear('yes, it is');
    expect(c.offerHelp).toHaveBeenCalledTimes(1);
    expect(said.at(-1)).toMatch(/911.*988/);
    finish();
    await first;
  });

  test('an offer of help still stands after somebody touched its nose or a flower', async () => {
    const [memory] = learn(emptyBook, 'I love the sea', 1).fresh;
    for (const touch of [(talk: Conversation) => talk.touched(), (talk: Conversation) => talk.recall(memory)]) {
      const { c } = company({ name: 'Avi' });
      const talk = new Conversation(c);
      await talk.hear('my brother screams every night');
      await touch(talk);
      expect(talk.waitingForAnswer).toBe(true);
      await talk.hear('yes');
      expect(c.offerHelp).toHaveBeenCalledTimes(1);
    }
  });

  test('an offer of help in the very first answer is not buried under another question', async () => {
    const { c, said } = company();
    const talk = new Conversation(c);
    await talk.greet(['I have had enough']);
    expect(said[0]).toMatch(/who can help\.$/);
    expect(talk.waitingForName).toBe(false);
    await talk.hear('yes');
    expect(c.offerHelp).toHaveBeenCalledTimes(1);
  });

  test('help that only the meaning asks for comes without a greeting, and without a question', async () => {
    const { c, said } = company({}, { grasp: async () => ({ danger: true }) });
    const talk = new Conversation(c);
    await talk.greet(['the letters are on the kitchen table']);
    expect(said[0]).toMatch(/^Stay a moment\..*988/);
    expect(said[0]).not.toMatch(/What are you called/);
    expect(talk.waitingForName).toBe(false);
  });

  test('waits for an answer once it has offered help', async () => {
    const { c } = company({ name: 'Avi' });
    const talk = new Conversation(c);
    expect(talk.waitingForAnswer).toBe(false);
    await talk.hear('my brother screams every night');
    expect(talk.waitingForAnswer).toBe(true);
    await talk.hear('no, it is only his team that loses');
    expect(talk.waitingForAnswer).toBe(false);
  });

  test('“what did you say?” means what is being said right now, and nothing that was forgotten', async () => {
    const { c, said } = company({ name: 'Avi' });
    const { slow, talking, finish } = unhurried(c, 2);
    const talk = new Conversation(slow);
    const first = talk.hear('tell me a joke');
    await vi.waitFor(() => expect(talking).toHaveLength(1));
    const second = talk.hear('what did you say?');
    await vi.waitFor(() => expect(talking).toHaveLength(2));
    expect(said[1]).toBe(said[0]);
    talk.forget();
    await talk.hear('what did you say?');
    expect(said[2]).not.toBe(said[0]);
    finish();
    await Promise.all([first, second]);
  });

  test('ignores silence, and mends what was misheard', async () => {
    const { c, world } = company({ name: 'Avi' });
    const talk = new Conversation(c);
    await talk.hear('   ');
    expect(c.showVisitor).not.toHaveBeenCalled();
    await talk.hear('Right my name in the stars');
    expect(world().starText).toBe('Avi');
  });

  test('lets itself be interrupted, even where there is no sound at all', async () => {
    const { c } = company();
    const timeline = new Timeline();
    const shown: string[] = [];
    const heard: string[] = [];
    const talk = new Conversation({ ...c, say: async (sentences) => {
      const said = await sayQuietly(sentences, timeline, (text) => shown.push(text));
      heard.push(said);
      return said;
    } });
    const greeting = talk.greet();
    await vi.waitFor(() => expect(shown).toEqual(['…Oh.']));
    const answer = talk.hear('Avi');
    await vi.waitFor(() => expect(shown.length).toBe(2));
    const replied = shown[1];
    const minute = setInterval(() => timeline.update(5), 0);
    await Promise.all([greeting, answer]);
    clearInterval(minute);
    expect(heard).toContain('…Oh.');
    expect(shown.slice(1).join(' ')).toBe(heard.find((said) => said.startsWith(replied)));
  });

  test('recalls a memory that was touched', async () => {
    const { c, said } = company({ name: 'Avi' });
    await new Conversation(c).recall({ id: 'a', kind: 'love', text: 'you love rain', at: 0 });
    expect(said[0].toLowerCase()).toContain('you love rain');
  });
});

describe('the first words, which wake it', () => {
  const NAMED = { name: 'Avi', visits: 3 };

  test.each(['Hello', 'hello?', 'Hi Mossback!', 'Good morning', 'Is anybody there?', 'Wake up', 'Can you hear me?', 'Hello, moss back.', 'Hey Moss pack', 'Hello, Listening Island', 'Is anybody listening?'])('a plain hello gets the whole greeting: %s', async (text) => {
    const { c, said } = company();
    await new Conversation(c).greet([text]);
    expect(said).toHaveLength(1);
    expect(said[0]).toMatch(/very long time\. What are you called\?$/);
    expect(c.showVisitor).not.toHaveBeenCalled();
  });

  test('a wish is granted before it asks for a name', async () => {
    const { c, said, world } = company();
    const talk = new Conversation(c);
    await talk.greet(['Hello?', 'Make it snow']);
    expect(world().weather).toBe('snow');
    expect(said[0]).toMatch(/^…Oh\. Hello, little one\. .+ What are you called\?$/);
    expect(said[0].match(/called/g)).toHaveLength(1);
    expect(talk.waitingForName).toBe(true);
    expect(c.showVisitor).toHaveBeenCalledWith('Make it snow');
  });

  test('nobody is asked for a name they have just given', async () => {
    const { c, said, book, world } = company();
    const talk = new Conversation(c);
    await talk.greet(["Hello, I'm Avi"]);
    expect(book().name).toBe('Avi');
    expect(world().starText).toBe('Avi');
    expect(said[0]).not.toContain('called');
    expect(talk.waitingForName).toBe(false);
  });

  test('whoever comes back without a name is asked for it, and never told it is missing once it is given', async () => {
    const [silent, open] = [company({ visits: 2 }), company({ visits: 2 })];
    await new Conversation(silent.c).greet(['Hello?']);
    expect(silent.said[0]).toMatch(/^You came back\. .+ What are you called\?$/);
    await new Conversation(open.c).greet(['Hello, my name is Ada']);
    expect(open.said[0]).toMatch(/^You came back\. .+ Ada\b/);
    expect(open.said[0]).not.toMatch(/called|never learned/);
  });

  test('a friend is welcomed, and then answered', async () => {
    const { c, said, world } = company(NAMED);
    await new Conversation(c).greet(['make it snow']);
    expect(said[0]).toContain('Avi');
    expect(world().weather).toBe('snow');
  });

  test('a cry for help at the end of a long story is not missed', async () => {
    const { c, said } = company();
    await new Conversation(c).hear(`${'I went to the shop and then I went home again. '.repeat(20)} I do not want to be alive anymore.`);
    expect(said[0]).toContain('988');
    expect(c.offerHelp).toHaveBeenCalled();
  });

  test('a cry for help is answered instead of being greeted, whatever else was said', async () => {
    const { c, said } = company();
    const talk = new Conversation(c);
    await talk.greet(['hello', 'I want to end my life', 'make it snow']);
    expect(said).toHaveLength(1);
    expect(said[0]).toMatch(/^Thank you for telling me\..*988/);
    expect(c.offerHelp).toHaveBeenCalled();
    expect(c.grant).not.toHaveBeenCalled();
    expect(talk.waitingForName).toBe(false);
  });
});

describe('forgetting what was said', () => {
  const SECRET = 'My sister Priya is moving to Lisbon';
  /** Not a thing that Mossback would plant, so only the conversation knows it. */
  const CODE = 'The door code is 4417';
  const MOON: readonly Message[] = [{ role: 'user', content: 'Tell me about the moon' }, { role: 'assistant', content: 'She is an old friend.' }];
  const leftOf = ({ forgotten }: Company): readonly Message[] | undefined => vi.mocked(forgotten).mock.lastCall?.[0];
  const lastNoted = ({ noted }: Company): string => (vi.mocked(noted).mock.lastCall?.[0] ?? []).map((m) => m.content).join('\n');

  test('“forget that” takes back the last thing, and leaves the rest', async () => {
    const { heard, helpers } = listener();
    const { c } = company({ name: 'Avi' }, helpers);
    const talk = new Conversation(c);
    await talk.hear('Tell me about the moon');
    await talk.hear('The quarterly spreadsheet in Lisbon needs another pivot table by the end of the week');
    expect(lastNoted(c)).toContain('Lisbon');
    await talk.hear('forget that');
    expect(c.forgotten).toHaveBeenCalledOnce();
    expect(leftOf(c)?.map((line) => line.content).join()).toMatch(/^Tell me about the moon,(?!.*(?:Lisbon|forget that))/);
    await talk.hear('what should we talk about next, do you think, on such a morning');
    expect(heard.at(-1)).not.toContain('Lisbon');
  });

  test('“forget that” in the middle of an answer takes back only that', async () => {
    const { c } = company({ name: 'Avi' });
    const { slow, talking, finish } = unhurried(c);
    const talk = new Conversation(slow, MOON);
    const unfinished = talk.hear('The quarterly spreadsheet in Lisbon needs a pivot');
    await vi.waitFor(() => expect(talking).toHaveLength(1));
    const request = talk.hear('forget that');
    await vi.waitFor(() => expect(talking).toHaveLength(2));
    finish();
    await Promise.all([unfinished, request]);
    expect(leftOf(c)).toEqual(MOON);
    expect(c.noted).not.toHaveBeenCalled();
  });

  test('“forget that” takes back the last thing, even while something from before is still being answered', async () => {
    const { c } = company({ name: 'Avi' });
    const { slow, talking, finish } = unhurried(c, 1);
    const talk = new Conversation(slow, MOON);
    const unfinished = talk.hear('make it snow');
    await vi.waitFor(() => expect(talking).toHaveLength(1));
    await talk.hear(CODE);
    expect(lastNoted(c)).toContain('4417');
    await talk.hear('forget that');
    expect(leftOf(c)).toEqual(MOON);
    finish();
    await unfinished;
    expect(c.noted, 'whatever was still on its way is not written down any more').toHaveBeenCalledOnce();
  });

  test('“forget that” takes back the last thing, even if something from before was only answered afterwards', async () => {
    const { c } = company({ name: 'Avi' });
    const { slow, talking, finish } = unhurried(c, 1);
    const talk = new Conversation(slow, MOON);
    const unfinished = talk.hear('make it snow');
    await vi.waitFor(() => expect(talking).toHaveLength(1));
    await talk.hear(CODE);
    finish();
    await unfinished;
    await talk.hear('forget that');
    expect(leftOf(c)?.map(({ content }) => content).join()).toMatch(/make it snow(?!.*4417)/);
  });

  test('“forget that” in the middle of a song takes back the song', async () => {
    const { c } = company({ name: 'Avi' });
    let end = (): void => undefined;
    const talk = new Conversation({ ...c, sing: () => new Promise((resolve) => { end = resolve; }) }, MOON);
    const song = talk.hear('sing for me');
    await vi.waitFor(() => expect(c.noted).toHaveBeenCalledOnce());
    await talk.hear('forget that');
    end();
    await song;
    expect(leftOf(c)).toEqual(MOON);
  });

  test('“forget that” takes back a name that was only just told, in the stars too', async () => {
    const { c, book, world } = company();
    const talk = new Conversation(c);
    await talk.hear('My name is Avi');
    expect(world().starText).toBe('Avi');
    await talk.hear('forget that');
    expect(book().name).toBeNull();
    expect(world().starText).toBeNull();
  });

  test('a name that was misheard can be taken back while it is still being repeated', async () => {
    const { c, book } = company();
    const { slow, talking, finish } = unhurried(c);
    const talk = new Conversation(slow);
    const unfinished = talk.hear('My name is Harvey');
    await vi.waitFor(() => expect(talking).toHaveLength(1));
    expect(book().name).toBe('Harvey');
    const request = talk.hear('forget that');
    await vi.waitFor(() => expect(talking).toHaveLength(2));
    finish();
    await Promise.all([unfinished, request]);
    expect(book().name).toBeNull();
  });

  test('a name from earlier is not what “that” means', async () => {
    const { c, book } = company();
    const talk = new Conversation(c);
    await talk.hear('My name is Avi');
    await talk.hear('make it snow');
    await talk.hear('forget that');
    expect(book().name).toBe('Avi');
  });

  test('something that only turned out to hurt is marked, so that it is not kept', async () => {
    const { c } = company({ name: 'Avi' }, { grasp: async () => ({ topic: 'grief' }) });
    await new Conversation(c).hear('she is not at the table any more');
    expect(vi.mocked(c.noted).mock.lastCall?.[0][0]).toMatchObject({ role: 'user', sore: true });
  });

  test('a language model is never told again', async () => {
    const { heard, helpers } = listener();
    const { c } = company({ name: 'Avi' }, helpers);
    const talk = new Conversation(c);
    await talk.hear(SECRET);
    await talk.hear('what should we talk about next, do you think, on such a morning');
    expect(heard.at(-1)).toContain('Lisbon');
    c.keep(emptyBook);
    talk.forget();
    await talk.hear('what should we talk about next, do you think, on such a morning');
    expect(heard.at(-1)).not.toContain('Lisbon');
  });

  test('saying so is enough, even if nothing had been written down', async () => {
    const { heard, helpers } = listener();
    const { c } = company({}, helpers);
    const talk = new Conversation(c);
    await talk.hear('The quarterly spreadsheet in Lisbon needs another pivot table by the end of the week');
    await talk.hear('forget everything');
    expect(c.forgotten).toHaveBeenCalledTimes(1);
    await talk.hear('what should we talk about next, do you think, on such a morning');
    expect(heard.at(-1)).not.toContain('Lisbon');
  });

  test('an answer that was on its way does not bring it back', async () => {
    const { heard, helpers } = listener();
    const { c } = company({ name: 'Avi' }, helpers);
    let letGo = (): void => undefined;
    const talk = new Conversation({ ...c, say: async (sentences) => {
      const said = await c.say(sentences);
      await new Promise<void>((resolve) => { letGo = resolve; });
      return said;
    } });
    const slow = talk.hear(SECRET);
    await vi.waitFor(() => expect(heard).toHaveLength(1));
    await new Promise((resolve) => setTimeout(resolve));
    talk.forget();
    c.keep(emptyBook);
    letGo();
    await slow;
    const next = talk.hear('what should we talk about next, do you think, on such a morning');
    await vi.waitFor(() => expect(heard).toHaveLength(2));
    await new Promise((resolve) => setTimeout(resolve));
    letGo();
    await next;
    expect(heard.at(-1)).not.toContain('Lisbon');
  });

  test('a thought that was still forming does not write the old book back', async () => {
    let decide: (meaning: Meaning) => void = () => undefined;
    const { c, book } = company({ ...learn(emptyBook, 'I love rain', 0).book, name: 'Avi' }, { grasp: () => new Promise((resolve) => { decide = resolve; }) });
    const talk = new Conversation(c);
    const thinking = talk.hear('the quarterly spreadsheet needs a pivot');
    talk.forget();
    c.keep(emptyBook);
    decide({});
    await thinking;
    expect(book()).toEqual(emptyBook);
    expect(c.quiet).toHaveBeenCalled();
  });

  test('from the menu, it also stops whatever is being said', async () => {
    const { c } = company({ name: 'Avi' });
    const aloud: string[] = [];
    const talk = new Conversation({ ...c, say: async (sentences) => {
      for await (const sentence of sentences) {
        aloud.push(sentence);
        talk.forget();
      }
      return aloud.join(' ');
    } });
    await talk.hear('are you real?');
    expect(aloud).toHaveLength(1);
    expect(talk.talking).toBe(false);
  });

  test('“forget that” means the flower that was just touched', async () => {
    const { memories } = learn(learn(emptyBook, 'I love rain', 0).book, 'I love snow', 0).book;
    const { c, book } = company({ name: 'Avi', memories });
    const talk = new Conversation(c);
    await talk.recall(memories[0]);
    await talk.hear('forget that');
    expect(book().memories.map((m) => m.text)).toEqual(['you love snow']);
    await talk.hear('forget that');
    expect(book().memories).toHaveLength(1);
  });
});
