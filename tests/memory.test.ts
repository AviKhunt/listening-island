import { describe, expect, test } from 'vitest';
import { forgetting, letGo } from '../src/mind/forgetting';
import { arrive, asYou, emptyBook, learn, loadBook, MAX_MEMORIES, saveBook, type Book } from '../src/mind/memory';
import { isAlsoName, nameFrom } from '../src/mind/names';
import { isSore } from '../src/mind/sore';

const NOW = 1_700_000_000_000;
const DAY = 86_400_000;
const told = (...texts: string[]): Book => texts.reduce((book, t) => learn(book, t, NOW).book, emptyBook);
const store = () => {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) };
};

describe('learning a name', () => {
  test.each([
    ['My name is Avi', 'Avi'],
    ["my name's avi", 'Avi'],
    ['Call me Maya please', 'Maya'],
    ["I'm Jean-Luc", 'Jean-Luc'],
    ['My name is Christian.', 'Christian'],
    ['my name is lucky', 'Lucky'],
    ["Hi, I'm Maya and I grew up by the sea", 'Maya'],
    ["I'm Avi from Long Beach", 'Avi'],
    ['Nice to meet you, I am Avi Khunt.', 'Avi Khunt'],
  ])('%s', (text, name) => expect(nameFrom(text)).toBe(name));

  test.each([
    ['Avi', 'Avi'],
    ["It's avi.", 'Avi'],
    ['um, avi khunt', 'Avi Khunt'],
    ['Hello, I am Zoë!', 'Zoë'],
    ['Christian', 'Christian'],
    ['Rainer', 'Rainer'],
    ['Lucky.', 'Lucky'],
    ['Avi. I have a dog called Biscuit', 'Avi'],
    ['avi, nice to meet you', 'Avi'],
    ['Avi, and you?', 'Avi'],
    ['Nice to meet you. Avi.', 'Avi'],
    ["it's leo, make it snow please", 'Leo'],
    ['i am ahmed and i am a nurse', 'Ahmed'],
    ['Avi here', 'Avi'],
    ['Avi is my name', 'Avi'],
    ['my friends call me Bo', 'Bo'],
  ])('when it has just asked: %s', (text, name) => expect(nameFrom(text, { asked: true })).toBe(name));

  test.each(["I'm tired", 'I am so happy', "I'm sorry", 'What is your name?', "I'd rather not say", 'no'])('is not fooled by: %s', (text) => {
    expect(nameFrom(text, { asked: true })).toBeNull();
  });

  test.each([
    'bye', 'stop', 'Pardon', 'wow', 'later', 'nothing', 'idk', 'never mind', "i'm starving", "i'm exhausted, sorry", 'Honestly, I forgot why I came here', 'Actually, not yet', 'Beautiful. I love it here.',
    'Incredible, this place', 'Dude, how old are you?', 'really?', 'I love rain, dogs, cats', 'Interesting. Go on.',
  ])('does not take this for a name, even after asking: %s', (text) => {
    expect(nameFrom(text, { asked: true })).toBeNull();
  });

  test.each(['I am Canadian.', "I'm Pregnant!", 'Call me crazy', 'Call me tomorrow', 'call me back when you can', "I'm Indian", 'I am Muslim.', 'I am Christian.', 'My name is hard to spell', 'My name is a secret', 'my name is not important'])('is not fooled at any other time by: %s', (text) => {
    expect(nameFrom(text)).toBeNull();
  });

  test('one word is not a name if it plainly means something else', () => {
    const means = (words: string): boolean => words === 'Snow';
    expect(nameFrom('Snow, please', { asked: true, means })).toBeNull();
    expect(nameFrom('Avi, please', { asked: true, means })).toBe('Avi');
    expect(nameFrom('Summer', { asked: true, means: () => true })).toBe('Summer');
  });

  test.each(['Summer', "It's Aurora.", 'rich'])('knows that this can be a name too: %s', (text) => expect(isAlsoName(text)).toBe(true));

  test('someone who has a name is only renamed when they say so', () => {
    expect(nameFrom("I'm Groot.", { known: 'Avi' })).toBeNull();
    expect(nameFrom('My name is Maya', { known: 'Avi' })).toBe('Maya');
    expect(nameFrom("I'm Maya.", { known: 'Avi', asked: true })).toBe('Maya');
    expect(learn({ ...emptyBook, name: 'Avi' }, "I'm Groot.", NOW).book.name).toBe('Avi');
  });
});

describe('remembering', () => {
  test.each([
    ['I love thunderstorms', 'you love thunderstorms'],
    ['I live in Long Beach.', 'you live in Long Beach'],
    ['I have a dog named Biscuit', 'you have a dog named Biscuit'],
    ['I work as a software engineer', 'you work as a software engineer'],
    ['Remember that my sister gets married in June', 'your sister gets married in June'],
    ['I failed my interview today', 'you failed your interview today'],
    ['I want to become a pilot', 'you want to become a pilot'],
    ["I'm Avi, I'm a software engineer from Long Beach", "you're a software engineer from Long Beach"],
  ])('%s', (text, kept) => expect(told(text).memories.map((m) => m.text)).toEqual([kept]));

  test.each(['I love you', 'I like that', 'What do you remember?', 'I want to see the whale', 'I want a rainbow', 'hello'])('does not keep: %s', (text) => {
    expect(told(text).memories).toEqual([]);
  });

  test('keeps each thing once, and lets the oldest go when full', () => {
    expect(told('I love rain', 'I love rain').memories).toHaveLength(1);
    const many = told(...Array.from({ length: MAX_MEMORIES + 5 }, (_, i) => `I love number ${i}`));
    expect(many.memories).toHaveLength(MAX_MEMORIES);
    expect(many.memories[0].text).toBe('you love number 5');
  });

  test('turns the words around', () => {
    expect(asYou("I'm sure my cat likes me and I was there myself")).toBe("you're sure your cat likes you and you were there yourself");
  });

  test.each([
    'I hate myself', 'I hate my life', 'I am a failure', "I'm a burden", 'I want to be dead',
    'I have a headache', 'I have a question', 'I have two hours', 'I have a meeting',
    'My question is why', 'My dog is dead', 'My mother is sick', 'My head is pounding', 'My laptop is broken', 'My back is killing me',
    'I passed out', 'I lost my mind', 'I broke down', 'I lost my grandmother', 'I had a miscarriage', 'My father has dementia', 'I got bullied at school',
  ])('does not plant pain or passing remarks: %s', (text) => {
    expect(told(text).memories).toEqual([]);
  });
});

describe('what hurts', () => {
  test.each([
    'I have a headache', 'my back aches', 'she is in pain', 'it was painful', 'he left me', 'my uncle was murdered', 'they took her to the hospital', 'he was hospitalised', 'someone stalked me', 'I DON’T FEEL SAFE, HE THREATENED ME',
    'my mum passed on yesterday', 'she passed on in March', 'we had to put my dog down', 'they put our old cat to sleep', 'I had to have him put down',
    'My grandad passed on two years ago', 'She passed on. I miss her.', 'my father has passed on', 'he passed on when I was ten',
    'we put our dog down last week', 'my cat had to be put down', 'he was put down this morning', 'we are putting our old dog down tomorrow', 'We had to put her to sleep.',
  ])('is recognised: %s', (text) => expect(isSore(text)).toBe(true));

  test.each([
    'I love painting', 'I love beaches', 'My sister teaches piano', 'My brother coaches a team', 'I work in hospitality', 'I love murder mysteries', 'my grandmother left me a ring', 'I grow celery stalks', 'I like horror films', 'a stroke of luck', 'I had a coffee',
    'I passed on the dessert', 'she passed on the recipe to me', 'I put the phone down', 'I put the baby to sleep', 'my dog lay down',
    'my grandma passed on her recipe to me', 'my dad passed on his love of gardening', 'the skills get passed on every day', 'the message was passed on this morning', 'she passed on so much to me',
    'I asked him to put down his phone', 'tell her to put down the book', 'I had to put it down and go to bed', 'I love it when you put down your phone', 'my dog put down his toy', 'I put the kitten down gently', 'I had to put him down for a nap',
  ])('is not mixed up with words that only look like it: %s', (text) => expect(isSore(text)).toBe(false));
});

describe('being asked to forget', () => {
  test.each([
    ['Forget everything about me', 'all'],
    ['forget everything', 'all'],
    ['Please forget me', 'all'],
    ['Mossback, forget what you know about me', 'all'],
    ['Can you forget everything I told you?', 'all'],
    ['I want you to forget everything', 'all'],
    ['delete everything you know about me', 'all'],
    ['Erase my memories', 'all'],
    ['Clear your memory', 'all'],
    ['forget my name', 'name'],
    ['forget that', 'last'],
    ['Forget what I said', 'last'],
    ['Okay, forget the last thing', 'last'],
    ['forget everything about my sister', 'some'],
    ['Forget my dog', 'some'],
  ])('%s', (text, what) => expect(forgetting(text)).toBe(what));

  test.each([
    "don't forget me", "Don't ever forget me", 'Please do not forget me', 'Will you forget me?', 'Did you forget my name?', 'Do you forget everything?',
    "I can't forget it", 'Never ever forget that', "I'll never forget that", 'You will forget me', 'I forget things', 'I want to forget everything', 'Have you forgotten me?',
    'Do you have forget-me-nots?', 'forget me nots', 'clear the sky', 'erase the writing', 'forget about it',
  ])('is not a request: %s', (text) => {
    expect(forgetting(text)).toBeNull();
  });
});

describe('letting go', () => {
  const book: Book = { ...told('My name is Avi', 'I love rain', 'I love snow'), visits: 4 };

  test('everything means everything, even how often they came', () => {
    expect(letGo('all', book, { now: NOW })).toEqual(emptyBook);
    expect(letGo('all', { ...emptyBook, visits: 4, lastVisit: NOW }, { now: NOW })).toEqual(emptyBook);
  });

  test('a name can go without the rest', () => {
    const after = letGo('name', book, { now: NOW });
    expect(after.name).toBeNull();
    expect(after.memories).toHaveLength(2);
  });

  test('the last thing only goes while it is still fresh', () => {
    expect(letGo('last', book, { now: NOW + 1000 }).memories.map((m) => m.text)).toEqual(['you love rain']);
    expect(letGo('last', book, { now: NOW + DAY })).toBe(book);
  });

  test('a flower that was just touched can be pulled up, however old it is', () => {
    const [rain] = book.memories;
    expect(letGo('last', book, { now: NOW + DAY, touched: rain.id }).memories.map((m) => m.text)).toEqual(['you love snow']);
  });

  test('“that” is all of what was just said, however much it was', () => {
    const said = 'My name is Avi and I love rain, and I grew up in Lisbon';
    expect(letGo('last', told(said), { now: NOW, said })).toMatchObject({ name: null, memories: [] });
  });

  test('“that” is nothing but what was just said', () => {
    expect(letGo('last', book, { now: NOW, said: 'Call me Avi' })).toMatchObject({ name: null, memories: book.memories });
  });

  test('a flower stays when the last thing they said had nothing to do with it', () => {
    expect(letGo('last', book, { now: NOW, said: 'make it snow' })).toBe(book);
  });

  test('something old goes too when it was just said again', () => {
    const after = letGo('last', book, { now: NOW + DAY, said: 'I love rain' });
    expect(after.memories.map((m) => m.text)).toEqual(['you love snow']);
    expect(after.name).toBe('Avi');
  });

  test('nothing to let go of leaves the book alone', () => {
    (['all', 'name', 'last', 'some'] as const).forEach((what) => expect(letGo(what, emptyBook, { now: NOW })).toBe(emptyBook));
    expect(letGo('some', book, { now: NOW })).toBe(book);
  });
});

describe('keeping the book between visits', () => {
  test('comes back as it was', () => {
    const s = store();
    const book = { ...told('My name is Avi', 'I love rain'), visits: 2 };
    saveBook(s, book);
    expect(loadBook(s)).toEqual(book);
  });

  test('starts afresh rather than failing on damaged data', () => {
    for (const junk of ['{', '[]', '{"version":1,"name":5}', '{"version":9}', '{"version":1,"name":null,"visits":1,"lastVisit":null,"memories":[{"text":7}]}']) {
      const s = store();
      s.setItem('mossback.book', junk);
      expect(loadBook(s)).toEqual(emptyBook);
    }
  });

  test('survives storage that refuses to work', () => {
    const broken = { getItem: () => { throw new Error('denied'); }, setItem: () => { throw new Error('full'); }, removeItem: () => undefined };
    expect(loadBook(broken)).toEqual(emptyBook);
    expect(saveBook(broken, told('I love rain'))).toBe(false);
  });

  test('leaves nothing behind when there is nothing to keep', () => {
    const s = store();
    saveBook(s, told('My name is Avi'));
    saveBook(s, emptyBook);
    expect(s.getItem('mossback.book')).toBeNull();
  });

  test('counts visits', () => {
    const first = arrive(emptyBook, NOW);
    expect(first).toMatchObject({ visits: 1, lastVisit: NOW });
    expect(arrive(first, NOW + 1000).visits).toBe(2);
  });
});
