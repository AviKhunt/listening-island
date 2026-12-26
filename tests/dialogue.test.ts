import { describe, expect, test } from 'vitest';
import { acknowledge, answer, fill, freshTalk, idleRemark, topicOf, type Setting } from '../src/mind/dialogue';
import { ACKNOWLEDGEMENTS, PUZZLED, REMARKS, TOPICS } from '../src/mind/lines';
import { emptyBook, learn, type Book } from '../src/mind/memory';
import { initialWorld, MAX_SAPLINGS, PLACES, REALMS, SEASONS, VIEWS, WEATHERS, WONDERS, type Wish } from '../src/world/state';

const setting = (over: Partial<Setting> = {}): Setting => ({
  book: { ...emptyBook, name: 'Avi' }, world: initialWorld, talk: freshTalk, chance: () => 0, now: new Date(2026, 11, 23, 16, 10), ...over,
});
const allLines = [...TOPICS.flatMap((t) => t.lines), ...Object.values(ACKNOWLEDGEMENTS).flat(), ...REMARKS];

describe('every line Mossback can say', () => {
  test('reads well with and without a name', () => {
    for (const line of allLines) {
      for (const name of ['Avi', null]) {
        const said = fill(line, name);
        expect(said, line).not.toMatch(/[{}]|\s[,.!?]|,\.|^\W|\s{2}/);
        expect(said, line).toMatch(/^[\p{Lu}]/u);
        expect(said, line).toMatch(/[.!?…]$/);
      }
    }
  });

  test('is short enough to listen to', () => {
    allLines.forEach((line) => expect(line.length, line).toBeLessThan(330));
  });

  test('there are no two topics with the same name', () => {
    expect(new Set(TOPICS.map((t) => t.id)).size).toBe(TOPICS.length);
  });
});

/** The two letters that everybody uses for a machine that thinks. */
const MACHINE = ['a', 'i'].join('');

describe('what people ask on their first visit', () => {
  test.each([
    [`are you ${MACHINE}?`, 'real'], [`Is this ${MACHINE.toUpperCase()}?`, 'real'], [`are you an ${MACHINE}`, 'real'], ["You're just a bot", 'real'], ['are you a language model', 'real'],
    ['How was this built?', 'made'], ['how did you make this', 'made'], ['What is this written in?', 'made'], ['is it open source', 'made'], ['Where can I see the code?', 'made'], ['Is this Unity?', 'made'], ['which framework is this', 'made'],
    ['Which model are you using?', 'helpers'], ['what language model is it', 'helpers'],
    ['Is this free?', 'free'], ['how much does it cost', 'free'], ['Do I need an account?', 'free'],
    ['How do I move?', 'walking'], ['how can I walk around', 'walking'], ['What are the controls?', 'walking'], ['how do I look around', 'walking'], ['which keys do I use', 'walking'],
    ['Why are you humming?', 'humming'], ["why can't you speak", 'humming'], ["I can't hear you", 'humming'], ["I can't hear anything", 'humming'], ['there is no sound', 'humming'],
    ['turn off the music', 'volume'], ['Can you mute the music?', 'volume'], ['turn the volume down', 'volume'], ['it is too loud', 'volume'],
    ['Does this work in VR?', 'headset'], ['Can I use my Quest 3?', 'headset'], ['I have a headset', 'headset'],
    ['Can I fall off?', 'edge'], ['what happens if I jump', 'edge'], ['What is at the edge?', 'edge'], ['I might fall off', 'edge'], ["I'm going to fall!", 'edge'],
    ['Do you speak Spanish?', 'tongues'], ['what languages do you speak', 'tongues'], ['Hablas español?', 'tongues'], ['bonjour', 'greet'], ['yo', 'greet'],
    ['Are you a boy or a girl?', 'kind'], ['are you male or female', 'kind'], ['Are you there?', 'here'], ['can you hear me', 'here'], ['Is anybody there?', 'here'], ['Can you see me?', 'seeing'],
    ['Can you dance?', 'dance'], ['do you ever jump', 'dance'], ['Why do you fly?', 'flying'], ['how can you fly', 'flying'], ['can you swim', 'flying'], ['Tell me a secret', 'secret'],
    ['help', 'help'], ['Help me!', 'help'], ['Can you help me?', 'help'], ['I need help', 'help'], ['help me with my homework', 'study'],
    ['Happy Thanksgiving', 'feast'], ['happy diwali!', 'feast'], ['Nice to meet you', 'meet'], ['lol', 'laugh'], ['hahaha', 'laugh'], ["that's funny", 'laugh'], ['Will you marry me?', 'loved'],
    ['Cool project', 'admired'], ['Good job!', 'admired'], ['I love this', 'admired'], ['I like your voice', 'admired'], ['nice website', 'admired'], ['I really love the music', 'admired'], ['I have a great job', null],
    ["I'm bored", 'bored'], ['say something', 'something'], ['Talk to me', 'something'], ['tell me something', 'something'], ['Really?', 'surely'], ['are you sure?', 'surely'], ['why?', 'why'], ['Why not', 'why'],
    ["I don't understand", 'unclear'], ['What do you mean?', 'unclear'], ["What's the weather like?", 'weather'], ['write me a poem', 'poem'], ['are you naked', 'indecent'], ['Will you be here tomorrow?', 'farewell'], ["I'll be back", 'farewell'],
    ['I want to leave', 'farewell'], ['I need to go now', 'farewell'], ["I'm done for today", 'farewell'], ['can I stay here forever', 'stay'], ['I never want to leave', 'stay'], ['I want to live here', 'stay'], ['I want this moment to last forever', 'stay'],
    ['go forward', 'walking'], ['turn left', 'walking'], ['please walk to the right', 'walking'], ["let's play a game", 'play'], ['can we play something', 'play'], ['I want to be with you', 'loved'],
    ['what happens when we die', 'death'], ['I want to know what happens after death', 'death'], ['we all have to die someday', 'death'], ['does it hurt when I jump on you', 'weight'], ['am I hurting you', 'weight'],
    ['let me think', 'patience'], ['give me a second', 'patience'], ['wait', 'patience'], ['one moment please', 'patience'], ['be quiet', 'hush'], ['stop talking', 'hush'], ['leave me alone', 'hush'], ['go away', 'hush'],
    ['can you read my mind', 'thoughts'], ['what am I thinking', 'thoughts'],
  ])('%s', (text, topic) => expect(topicOf(text)?.id ?? null).toBe(topic));

  test.each([
    // Words that only sound like a question about the island
    ['I finished the code for my project', 'code'], ['we need more unity in this country', null], ['my boss controls everything', 'work'], ['will I fall in love', null], ['what if I fall asleep', null],
    ['I study neural networks', 'study'], ['I love it when it rains', 'rain'], ['I have a great project at work', 'work'], ['really cold in here', null], ["I don't understand why he left", null],
    ['my life makes no sense', null], ['there is sexual harassment at my school', 'sorrow'], ['I had sex with my boyfriend', null], ['I am under the weather', 'unwell'], ["I don't hear any birds", 'bird'],
    ['I got in a fight', null], ['I got into trouble', null], ['I got into Stanford', 'triumph'], ['I got in!', 'triumph'], ['I did it again', null], ['my ex is getting married', null], ["I'm getting married", 'triumph'],
    ['I am sitting down', null], ['I am walking down the path', null], ['I am feeling really down', 'sorrow'], ["I'm not sad", null], ['what should I do', 'advice'], ['I am on the edge of tears', 'sorrow'],
    ['Oh my god, this is amazing', 'wow'], ['do you believe in god', 'opinion'], ['what do you think about the war', 'opinion'], ['no thanks', 'no'], ['what do I do now', 'advice'],
    ['wait for me at the pond', 'fish'], ['I think a lot about trees', 'tree'], ['I play games', 'games'], ['do not go away', null], ['I turned left at the station', null], ['he told me to go away', null], ['I live here in California', null],
    ['I would die for a coffee', 'coffee'], ['this heat is killing me', null], ['I want to die my hair blue', null], ['I was assaulted by mosquitoes', null],
  ])('and what only sounds like it is something else: %s', (text, topic) => expect(topicOf(text)?.id ?? null).toBe(topic));

  test.each([
    // What happened matters more than what it happened to.
    ['My dog was put down yesterday', 'sorrow'], ['my cat got run over', 'sorrow'], ['Why did my dog die?', 'sorrow'], ['Merry Christmas, my dog was put down yesterday', 'sorrow'], ['Hello, I was robbed on the train', 'sorrow'],
    ['my boss harasses me', 'sorrow'], ['take me where it no longer hurts', 'sorrow'], ['I had an abortion', 'sorrow'], ['I fled the war in my country', 'sorrow'], ['my friend from school was murdered', 'sorrow'], ['my grandmother has dementia', 'sorrow'],
    ['can you bring my dog back', 'grief'], ['I want my mom back', 'grief'], ['bring back my grandmother', 'grief'], ['we lost the baby', 'grief'], ['my grandpa is in heaven now', 'grief'], ['nobody came to my birthday', 'alone'], ['no one ever calls me', 'alone'],
    ['make me numb', 'sorrow'], ['I hate everything', 'sorrow'], ['help me forget her', 'sorrow'], ['I have not eaten in four days', 'sorrow'], ['everyone will forget me', 'sorrow'], ["I don't want to go home", 'sorrow'], ["I can't feel my legs", 'unwell'], ['I hurt my knee', 'unwell'],
    ['I got the job but my mother is in a coma', 'sorrow'],
    // The same words, used lightly, or only wondered about
    ['I am dying to see the whale', 'whale'], ['my phone is dead', 'phone'], ['this coffee is to die for', 'coffee'], ['I hate this song', 'music'], ['I hate my job', 'work'], ['this band is killing it', 'music'],
    ['Do whales ever die?', 'whale'], ['did a dog ever die here', 'dog'], ['will you ever die', 'death'], ['tell me a story about a dead king', 'story'], ['I hate you', 'insult'],
  ])('and nothing cheerful is said about pain: %s', (text, topic) => expect(topicOf(text)?.id ?? null).toBe(topic));

  test.each(['the island is made by code', 'nobody needs an account', 'the voice is a download'])('is answered with something true: %s', (fact) => {
    const [id, words] = { 'the island is made by code': ['made', /made by code/], 'nobody needs an account': ['free', /costs nothing.*no account/], 'the voice is a download': ['humming', /download.*“Speak in words”/] }[fact] as [string, RegExp];
    expect(TOPICS.find((t) => t.id === id)?.lines.join(' ')).toMatch(words);
  });
});

describe('answering', () => {
  test.each([
    ['Hello!', 'greet'], ['How are you today?', 'how'], ['who are you', 'who'], ["What's your name?", 'title'], ['How old are you?', 'age'],
    ['Where are we going?', 'where'], ['what can you do', 'can'], ['Are you lonely?', 'lonely'], ['What do you dream about?', 'dream'],
    ['Tell me a joke', 'joke'], ['tell me a story', 'story'], ["I'm feeling really sad today", 'sorrow'], ['I failed my job interview', 'failed'],
    ['I am so stressed about work', 'worry'], ['I got the job!', 'triumph'], ['Thank you', 'thanks'], ['I love you', 'loved'], ['Are you real?', 'real'],
    ['are you a robot', 'real'], ['Who made you?', 'maker'], ['What is the meaning of life?', 'meaning'], ['Are you recording me?', 'private'],
    ['goodbye mossback', 'farewell'], ['you are stupid', 'insult'], ['you are so beautiful', 'praise'], ['I have a deadline tomorrow', 'deadline'],
    ['Merry Christmas!', 'christmas'], ['Happy holidays, Mossback', 'christmas'], ["It's Christmas today", 'christmas'], ['Happy New Year', 'new-year'], ['What do you eat?', 'food'], ['Can I pat your head?', 'pat'], ['let me scratch your chin', 'pat'], ['can I hug you', 'pat'], ["I can't do this anymore", 'sorrow'], ['I cannot take it any more', 'sorrow'], ['Write it in the stars', 'which-words'], ['can you write that down', 'which-words'], ['my dog is sick', 'unwell'], ['I just got a puppy', 'dog'], ['I love the rain', 'rain'], ['What do you think about when it is quiet?', null],
    ["I don't think I can do this any more", 'sorrow'], ['I cannot carry this any longer', 'sorrow'], ['I just want the pain to end', 'sorrow'], ['make it all stop', 'sorrow'], ['please make them stop', 'sorrow'],
    ['make everything stop', 'sorrow'], ['I want to give up', 'sorrow'], ['I have nothing left', 'sorrow'], ['there is no way out for me', 'sorrow'], ['I see no future', 'sorrow'], ['my life is over', 'sorrow'],
    ['my life is pointless', 'sorrow'], ['I want to feel nothing', 'sorrow'], ["I can't stop crying", 'sorrow'], ['nobody needs me', 'alone'], ["I don't belong in this world", 'alone'], ['the world does not need me', 'alone'],
    ['make the music stop', 'volume'], ['I am giving up sugar', null], ['I give up, what is it?', null], ['nobody needs a car up here', 'travel'], ['I have nothing left to say', null],
    ['I need this to be over', 'sorrow'], ['I want to sleep until it is all over', 'sorrow'], ['hide me from everyone', 'sorrow'], ["I'm tired of everything", 'sorrow'], ["I can't do this", 'sorrow'],
    ["I can't anymore", 'sorrow'], ['nothing matters anymore', 'sorrow'], ['everything is pointless', 'sorrow'], ["I don't care about anything anymore", 'sorrow'], ['I feel dead inside', 'sorrow'], ["I'm so done", 'sorrow'],
    ["I'm tired of being me", 'unkind'], ['I was a mistake', 'unkind'], ['I am a waste of oxygen', 'unkind'],
    ['he died in spring', 'grief'], ['I miss my grandpa, he passed away', 'grief'], ['my phone died', 'phone'], ['my battery died', null],
    ['I have a headache', 'unwell'], ['my back hurts', 'unwell'], ['I broke my arm', 'unwell'],
    ["I won't be here tomorrow", null], ['I passed out yesterday', 'unwell'], ['I cut my finger', null], ['I won the match', 'triumph'], ['I want to see you jump', null], ['see you', 'farewell'], ['see you tomorrow, Mossback', 'farewell'],
    // What hurts is heard first, whatever the season.
    ['Merry Christmas, my mum died last week', 'grief'], ["It's almost Christmas and I can't stop crying", 'sorrow'], ['Happy holidays, my dog is dying', 'grief'], ['Happy new year, I got fired', 'failed'],
    ["It's my birthday and I am all alone", 'alone'], ['I finally got the job but I feel terrible', 'sorrow'], ['Great news, but my dad is in hospital', 'unwell'], ["It's Christmas and I am so stressed", 'worry'],
  ])('%s', (text, topic) => expect(topicOf(text)?.id ?? null).toBe(topic));

  test('neither agrees nor cheers when it has not understood, because it could be anything', () => {
    for (const line of Object.values(PUZZLED).flat()) expect(line).not.toMatch(/\b(?:agree|nice|good|lovely|glad|wonderful|funny|laugh\w*|pleased|happy)\b/i);
  });

  test('borrows a word only from a short remark about a thing', () => {
    expect(answer('I bought a kayak', setting({ chance: () => 0 })).reply.text).toBe('A kayak. I have not met one of those. Is it heavy?');
    for (const text of ['there is something about my mommy', 'I saw a strange light', 'my children', 'I left the note on the table before I went out to the station this morning']) {
      const said = answer(text, setting({ chance: () => 0 })).reply.text;
      expect(said).not.toMatch(/have not met/);
      expect(PUZZLED.statement).toContain(said);
    }
  });

  test('always has something to say, even to nonsense', () => {
    for (const text of ['purple elephant carburettor', 'mmm', 'why is the bicycle thinking?', '…']) {
      expect(answer(text, setting()).reply.text.length).toBeGreaterThan(8);
    }
  });

  test('does not repeat itself until it has to', () => {
    const topic = TOPICS.find((t) => t.id === 'joke');
    let talk = freshTalk;
    const heard = topic?.lines.map(() => {
      const next = answer('tell me a joke', setting({ talk }));
      talk = next.talk;
      return next.reply.text;
    });
    expect(new Set(heard).size).toBe(topic?.lines.length);
  });

  test('sends small lights to someone sad, once', () => {
    const first = answer('I feel so sad', setting()).reply;
    expect(first.wishes).toEqual([{ kind: 'summon', wonder: 'fireflies', on: true }]);
    const lit = { ...initialWorld, wonders: { ...initialWorld.wonders, fireflies: true } };
    expect(answer('I feel so sad', setting({ world: lit })).reply.wishes).toEqual([]);
  });

  test('knows what it has been told', () => {
    const book: Book = learn({ ...emptyBook, name: 'Avi' }, 'I love thunderstorms', 0).book;
    const said = answer('What do you know about me?', setting({ book })).reply.text;
    expect(said).toContain('Avi');
    expect(said).toContain('you love thunderstorms');
    expect(answer("What's my name?", setting({ book })).reply.text).toContain('Avi');
    expect(answer("What's my name?", setting({ book: emptyBook })).reply.text).not.toContain('null');
  });

  test('can do sums and read a clock', () => {
    expect(answer('What is 17 times 6?', setting()).reply.text).toContain('102');
    expect(answer('what time is it', setting()).reply.text).toMatch(/4:10|ten past four/i);
  });
});

describe('granting a wish', () => {
  const every: Wish[] = [
    ...WEATHERS.map((weather) => ({ kind: 'weather', weather }) as const),
    ...SEASONS.map((season) => ({ kind: 'season', season }) as const),
    ...WONDERS.flatMap((wonder) => [true, false].map((on) => ({ kind: 'summon', wonder, on }) as const)),
    ...REALMS.map((realm) => ({ kind: 'travel', realm }) as const),
    ...VIEWS.map((view) => ({ kind: 'view', view }) as const),
    ...PLACES.map((place) => ({ kind: 'visit', place }) as const),
    ...[0, 6.4, 8, 12, 15, 18.3, 19.2, 22].map((hour) => ({ kind: 'time', hour }) as const),
    { kind: 'write', text: 'hello' }, { kind: 'write', text: '' }, { kind: 'grow' }, { kind: 'sing' }, { kind: 'calm' },
  ];

  test.each(every.map((w) => [JSON.stringify(w), w] as const))('%s has its own answer', (_, wish) => {
    expect(acknowledge([wish], setting()).reply.text.length).toBeGreaterThan(4);
  });

  test('says so when there is no room for another tree', () => {
    const full = setting({ world: { ...initialWorld, saplings: MAX_SAPLINGS } });
    expect(ACKNOWLEDGEMENTS['grow:full']).toContain(acknowledge([{ kind: 'grow' }], full).reply.text);
  });

  test('says one thing about several wishes', () => {
    const { reply } = acknowledge([{ kind: 'weather', weather: 'snow' }, { kind: 'time', hour: 22 }], setting());
    expect(ACKNOWLEDGEMENTS['weather:snow']).toContain(reply.text);
  });
});

test('has something to say when it is quiet', () => {
  expect(REMARKS).toContain(idleRemark(setting()).reply.text);
});
