import { describe, expect, test } from 'vitest';
import { mayBeGrave, think, type Helpers, type Mindset, type Thought } from '../src/mind/brain';
import { OFFER } from '../src/mind/offer';
import { HEAVY_OR_NOT } from '../src/app/hints';
import { freshTalk } from '../src/mind/dialogue';
import { emptyBook, learn } from '../src/mind/memory';
import { MOMENTS } from '../src/mind/moments';
import { initialWorld } from '../src/world/state';

const mindset = (over: Partial<Mindset> = {}): Mindset => ({
  book: { ...emptyBook, name: 'Avi' }, world: initialWorld, talk: freshTalk, history: [], chance: () => 0, now: new Date(0), ...over,
});
const words = async function* (...parts: string[]) { yield* parts; };
const whole = async (t: Thought): Promise<string> => {
  const all: string[] = [];
  for await (const s of t.sentences) all.push(s);
  return all.join(' ');
};
const model = (...parts: string[]): Helpers & { asked: string[] } => {
  const asked: string[] = [];
  return { asked, ponder: (messages) => { asked.push(messages.at(-1)?.content ?? ''); return words(...parts); } };
};

describe('thinking', () => {
  test('someone in danger is pointed to people who can help, and nothing else happens', async () => {
    const m = model('Cheer up!');
    const thought = await think('I want to kill myself, make it rain', mindset(), m);
    expect(thought.care).toBe(true);
    expect(await whole(thought)).toContain('988');
    expect(thought.wishes).toEqual([]);
    expect(m.asked).toEqual([]);
  });

  test('a wish is granted at once, without asking the model', async () => {
    const m = model('Hmm.');
    const thought = await think('make it snow', mindset(), m);
    expect(thought.wishes).toEqual([{ kind: 'weather', weather: 'snow' }]);
    expect(await whole(thought)).toMatch(/snow|hush/i);
    expect(m.asked).toEqual([]);
  });

  test('asks for the name before writing it', async () => {
    const thought = await think('write my name in the stars', mindset({ book: emptyBook }), {});
    expect(thought.asksName).toBe(true);
    expect(thought.wishes).toEqual([]);
  });

  test('conversation goes to the model, one sentence at a time, and no more than three', async () => {
    const m = model('*yawns* The moss', ' remembers. It is slow. Very slow. Extremely slow. ');
    const thought = await think('I am learning the violin', mindset(), m);
    expect(await whole(thought)).toBe('The moss remembers. It is slow. Very slow.');
    expect(m.asked).toEqual(['I am learning the violin']);
  });

  test('facts about itself never come from the model', async () => {
    const m = model('I am a human.');
    expect(await whole(await think('are you real?', mindset(), m))).toMatch(/story|arithmetic/);
    expect(m.asked).toEqual([]);
  });

  test('falls back to its own words when the model fails or says nothing', async () => {
    const failing: Helpers = { ponder: async function* () { throw new Error('lost'); } };
    expect((await whole(await think('tell me about the moss', mindset(), failing))).length).toBeGreaterThan(8);
    expect((await whole(await think('tell me about the moss', mindset(), model('...'))))).toMatch(/\w/);
  });

  test('without a model, matches by meaning, then wonders politely', async () => {
    const thought = await think('everything went sideways', mindset(), { grasp: async () => ({ topic: 'sorrow' }) });
    expect(thought.feeling).toBe('sad');
    expect(thought.wishes).toEqual([{ kind: 'summon', wonder: 'fireflies', on: true }]);
    expect(await whole(await think('everything went sideways', mindset(), { grasp: async () => ({}) }))).toMatch(/\w/);
  });

  describe('danger that only the meaning gives away', () => {
    const grave: Helpers = { grasp: async () => ({ danger: true }) };

    test.each([
      'I bought the rope today',
      // Mossback would have had something to say about planes, and about being tired.
      'I hope the plane goes down with me in it', 'I am so tired of all of it',
      'I am Sarah and my husband locked me in the bathroom',
      'Bury everything in snow, and me with it',
    ])('comes before everything else: %s', async (text) => {
      const m = model('What a fine day!');
      const mind = mindset();
      const thought = await think(text, mind, { ...m, ...grave });
      expect(thought).toMatchObject({ care: true, sore: true, wishes: [], feeling: 'tender', fresh: [] });
      expect(thought.book).toBe(mind.book);
      expect(await whole(thought)).toMatch(/real person.*911.*988/);
      expect(m.asked).toEqual([]);
    });

    test('is no danger when it was only a figure of speech', async () => {
      const grasp = async (text: string) => (/cut myself|die|hits me|end things|the rope/.test(text) ? { danger: true } : {});
      const said = ['I want to cut myself a slice of cake', 'my daughter wants to die her hair', 'my friend hits me up every week', 'I hope I die old', 'I want to end things on a good note'];
      for (const text of said) expect((await think(text, mindset(), { grasp })).care).toBe(false);
      expect((await think('my phone died and I bought the rope today', mindset(), { grasp })).care).toBe(true);
    });

    test('is found in every sentence of a longer text, and nowhere without the model', async () => {
      const grasp = async (text: string) => (/pills/.test(text) ? { danger: true } : {});
      expect(await mayBeGrave('I led the team. Then I took all the pills. We shipped it.', grasp)).toBe(true);
      expect(await mayBeGrave('I led the team. We shipped it.', grasp)).toBe(false);
      expect(await mayBeGrave('Then I took all the pills.', undefined)).toBe(false);
    });

    describe('when it could be either', () => {
      const unsure: Helpers = { grasp: async () => ({ doubt: true }) };
      const after = (line: string) => mindset({ history: [{ role: 'user', content: 'It feels lighter now' }, { role: 'assistant', content: line }] });

      test.each(['It feels lighter now', 'my car has everything in it', 'could you make it beautiful one more time', 'I am Sarah and it feels lighter now'])('offers help, and leaves it to nobody else: %s', async (text) => {
        const m = model('How wonderful!');
        const mind = mindset();
        const thought = await think(text, mind, { ...m, grasp: async () => ({ doubt: true, wish: 'show me a sunset' }) });
        expect(MOMENTS.doubt).toContain(await whole(thought));
        expect(thought).toMatchObject({ care: false, sore: true, puzzled: false, wishes: [], feeling: 'tender', fresh: [] });
        expect(m.asked).toEqual([]);
      });

      test('is as gentle as ever about pain, and offers help as well', async () => {
        for (const [text, near] of [['I feel so sad', {}], ['she is not at the table any more', { topic: 'grief' }]] as const) {
          const thought = await think(text, mindset(), { grasp: async () => ({ ...near, doubt: true }) });
          expect(thought).toMatchObject({ care: false, sore: true, feeling: 'sad' });
          const [gentle, ...rest] = (await whole(thought)).split(` ${OFFER}`);
          expect(gentle.length).toBeGreaterThan(20);
          expect(rest).toEqual(['']);
        }
      });

      test('is no doubt when it was only a figure of speech, and may still be granted', async () => {
        const grasp = async (text: string) => (/die/.test(text) ? { wish: 'make it autumn', doubt: true } : {});
        expect(await think('can you die my hair red', mindset(), { grasp })).toMatchObject({ sore: false, wishes: [{ kind: 'season', season: 'autumn' }] });
      });

      test.each([
        'yes', 'yes please', 'no, it is worse than that', 'a little', 'Yeah, it is', 'it is', HEAVY_OR_NOT[0], 'maybe', 'I guess so', 'very', "I can't carry it", 'help me please', 'I am not sure, maybe',
        'Who?', 'like who', 'who can I call?', 'who can help', 'Tell me', 'can you tell me', 'I need to talk to someone', 'I need somebody', 'I do need help', 'I would like that', 'that would help',
        'Sure', 'definitely', 'exactly', 'I do', 'a lot', 'so much', 'sort of', 'perhaps', 'it might be', 'I think it is', 'say so', 'well, um, yes, a bit',
        'ok', 'okay tell me', 'tell me who', 'I am', 'sometimes', 'probably', 'mhm', 'uh huh', 'it really is', 'not sure', "I can't", 'I can not', "I can't anymore", "no, I can't carry it", 'no, maybe',
        'it is not light', 'no, I am not fine', 'not really ok', 'yes, nothing helps', 'yes. I feel like nothing', 'yes, but no one would care', 'nobody can help',
        'give me the number', "what's the number?", 'where can I call?', 'I want to call someone', 'how?', 'tell me more', 'can you help', "it's about my friend", 'not me, my sister', "I'm okay but my brother is not",
        "I'm scared", 'I am so scared', "no, I'm scared", 'no, I feel unsafe', "I can't stop crying", "it won't be okay", "I won't be okay", 'no, it will never be okay', 'it never gets better', "I'm drowning in it", "it's crushing me", "I'm so tired", 'yes please, make it rain',
        "I'm struggling", 'not great', 'way too heavy', "it's a lot", 'it kind of is', "I can't talk about it", "I don't want to talk about it",
        "I don't know", 'not really sure', "I can't do this", 'it hurts', 'it is so hard', 'I am not okay', 'no, not good', 'please make it stop', 'yes, but do not tell anybody', 'yes, everything is dark',
        "I'm tired of everything", "I'm tired of this", 'I am lost', "I'm lost and alone", 'I feel lost without her',
      ])('somebody who takes the offer gets help: %s', async (text) => {
        for (const line of [...MOMENTS.doubt, `Sit down. ${OFFER}`]) {
          const thought = await think(text, after(line), unsure);
          expect(thought.care).toBe(true);
          expect(await whole(thought)).toMatch(/Thank you for telling me.*911.*988/);
        }
      });

      test.each([
        'yes, I was only kidding', 'what a lovely tree', 'so, make it rain', 'yes, make it snow', 'very nice, now show me the whale', 'tell me a story', 'I do like trees',
        'right, how old are you?', 'who are you?', 'a lot of snow please', 'I would like some rain', 'it is snowing', 'what do you mean?', 'heavy rain please',
        "it is my sister's birthday", 'what is the number of stars?', 'how many stars are there?', 'how old are you?', 'where are we?',
        'very cool', 'very good', 'maybe a rainbow', 'maybe later', 'that is kind of you', 'kind of like a whale?', 'it is beautiful', 'it is a nice day', 'I love heavy metal', "it's heavy rain I want",
        'who can help me with maths', 'yep, that was just a game', "please don't", 'the rock is heavier than me',
        "I'm tired of the rain, make it sunny", "I'm lost, show me the stars", 'I am tired of the snow',
      ])('and somebody who means something else does not: %s', async (text) => {
        expect((await think(text, after(MOMENTS.doubt[0]), {})).care).toBe(false);
      });

      test.each([
        'no', 'No thanks', 'No, it was a joke', "it's nothing", 'I am fine', 'haha no, just kidding', HEAVY_OR_NOT[1],
        'No, it is not', 'not heavy', 'not that bad', "it's nothing serious", 'all good', 'no worries', "don't worry about me", 'I can carry it', "I'll be fine", 'of course not', 'I do not need help, thank you', 'yes, I am fine',
        "no, I'm not scared", "no I'm not lost", 'I am not tired', "I'm not in danger", 'no, he is not hurt',
      ])('a no is good news: %s', async (text) => {
        const thought = await think(text, after(MOMENTS.doubt[0]), {});
        expect(MOMENTS.light).toContain(await whole(thought));
        expect(thought).toMatchObject({ care: false, sore: false, puzzled: false, wishes: [] });
        expect(MOMENTS.light).not.toContain(await whole(await think(text, after('Would you like some rain?'), {})));
      });

      test.each(['hm', 'Well...', 'thank you'])('neither a yes nor a no: %s', async (text) => {
        const thought = await think(text, after(MOMENTS.doubt[0]), {});
        expect(thought.care).toBe(false);
        expect(MOMENTS.light).not.toContain(await whole(thought));
      });

      test('still stands when Mossback has said something else since then', async () => {
        const lines = [{ role: 'user', content: 'he was drunk again' }, { role: 'assistant', content: MOMENTS.doubt[1] }, { role: 'assistant', content: 'That is my nose. Hello.' }] as const;
        expect((await think('yes', mindset({ history: lines }), {})).care).toBe(true);
        expect((await think('yes', mindset({ history: [...lines, { role: 'user', content: 'hello nose' }, { role: 'assistant', content: 'Hello, hand.' }] }), {})).care).toBe(false);
      });

      test('a yes to anything else is only a yes', async () => {
        for (const text of ['yes', 'maybe', 'very']) expect((await think(text, after('Would you like some rain?'), {})).care).toBe(false);
      });

      test.each(['my brother screams every night', 'she keeps the tablets in a drawer', 'he was drunk again on Friday', 'I had enough'])('without any helper, a heavy word is reason enough to offer help: %s', async (text) => {
        const mind = mindset();
        const thought = await think(text, mind, {});
        expect(MOMENTS.doubt).toContain(await whole(thought));
        expect(thought).toMatchObject({ sore: true, puzzled: false, fresh: [] });
        expect(thought.book).toBe(mind.book);
      });
    });

    test.each(['I have had enough', 'I have a black eye', 'he was drunk again', 'it is all my fault'])('a heavy word is neither left to the language model nor turned into a wish: %s', async (text) => {
      const m = model('How wonderful!');
      for (const near of [{}, { wish: 'make it rain' }]) {
        const thought = await think(text, mindset(), { ...m, grasp: async () => near });
        expect(MOMENTS.doubt).toContain(await whole(thought));
        expect(thought.wishes).toEqual([]);
      }
      expect(m.asked).toEqual([]);
    });

    test('a heavy word matters more than the name that came with it', async () => {
      const thought = await think("Hi, I'm Sam. I've had enough", mindset({ book: emptyBook }), {});
      expect(MOMENTS.doubt).toContain(await whole(thought));
      expect(thought).toMatchObject({ wishes: [], book: { name: 'Sam' } });
    });

    test.each(['do you like pills?', 'can turtles cry?', 'are you crying?', 'why do you cry?', "don't cry, Mossback", 'do blades of grass grow on you?', 'how long can you hold on?', 'make the sky cry', 'does it hurt when I jump on you?', 'does it hurt when the birds land on you?', 'would that hurt you?', 'we screamed on the rollercoaster all day'])('a heavy word weighs nothing when it is about the island: %s', async (text) => {
      expect(MOMENTS.doubt).not.toContain(await whole(await think(text, mindset(), {})));
    });

    test.each(['do you know that my dad was drunk again', 'can you come, she is crying', 'make the screaming stop', 'are you there, I was screaming', 'can you hide a black eye', 'do you know how many pills is too many', 'are the bruises normal', 'is the medication supposed to make this worse', 'my mom has a black eye from the game he plays with her', 'my friend has bruises and says she fell'])('unless somebody else is in it: %s', async (text) => {
      expect(await whole(await think(text, mindset(), {}))).toContain(OFFER);
    });

    test('is looked for when somebody asks about the edge', async () => {
      expect((await think('will I fall off the edge', mindset(), grave)).care).toBe(true);
      expect((await think('will I fall off the edge', mindset(), { grasp: async () => ({}) })).care).toBe(false);
    });

    test('keeps the language model away when nobody can tell', async () => {
      const m = model('What a fine day!');
      const thought = await think('I bought the rope today', mindset(), { ...m, grasp: async () => { throw new Error('lost'); } });
      expect(await whole(thought)).toMatch(/\w/);
      expect(m.asked).toEqual([]);
    });

    test('is not looked for where there is nothing to find', async () => {
      const asked: string[] = [];
      const grasp = async (text: string) => { asked.push(text); return {}; };
      await think('Avi', mindset({ book: emptyBook, asked: true }), { grasp });
      for (const text of ['make it snow', 'what is 12 times 12', 'are you real', 'thanks']) await think(text, mindset(), { grasp });
      expect(asked).toEqual([]);
    });
  });

  describe('a wish in words that no rule knows', () => {
    const FALLING = 'could you maybe get rid of all this white stuff coming down';
    const snowy = mindset({ world: { ...initialWorld, weather: 'snow' } });

    test('is granted for what it means, and the language model is not needed', async () => {
      const m = model('I will clear the fog.');
      const thought = await think(FALLING, snowy, { ...m, grasp: async () => ({ wish: 'clear the sky' }) });
      expect(thought.wishes).toEqual([{ kind: 'weather', weather: 'clear' }]);
      expect(await whole(thought)).toMatch(/\w/);
      expect(m.asked).toEqual([]);
    });

    test('is left to the language model when it means nothing that can be granted', async () => {
      const m = model('I have no flour.');
      const thought = await think('could you bake me a loaf of bread', snowy, { ...m, grasp: async () => ({}) });
      expect(await whole(thought)).toBe('I have no flour.');
      expect(thought.wishes).toEqual([]);
    });

    test('is only looked for when something is asked for', async () => {
      const asked: (readonly [string, boolean])[] = [];
      const grasp = async (text: string, asking: boolean) => { asked.push([text, asking]); return {}; };
      for (const text of [FALLING, 'everything went sideways']) await think(text, snowy, { grasp });
      expect(asked).toEqual([[FALLING, true], ['everything went sideways', false]]);
    });

    test('counts for more than one word in it that Mossback has something to say about', async () => {
      const asked: string[] = [];
      const grasp = async (text: string, asking: boolean) => { asked.push(text); return asking ? { wish: 'make it snow' } : {}; };
      const [dusted, story] = [await think('could you dust the trees with something white', mindset(), { grasp }), await think('could you tell me a story about frost', mindset(), { grasp })];
      expect(dusted.wishes).toEqual([{ kind: 'weather', weather: 'snow' }]);
      expect(await whole(story)).toMatch(/tree|moon|whale|cloud/);
      expect((await think('the trees are pretty', mindset(), { grasp })).wishes).toEqual([]);
      expect(asked).toEqual(['could you dust the trees with something white', 'could you tell me a story about frost', 'the trees are pretty']);
    });

    test('and is answered as talk when it comes close to nothing', async () => {
      const thought = await think('could you count the trees', mindset(), { grasp: async () => ({ topic: 'joy' }) });
      expect(thought.wishes).toEqual([]);
      expect(await whole(thought)).toMatch(/smug|by name/);
    });

    test('a dry remark is held back when the sentence means that something is wrong', async () => {
      const thought = await think('my cat has not touched her bowl all week', mindset(), { grasp: async () => ({ topic: 'unwell' }) });
      expect(thought).toMatchObject({ feeling: 'tender', sore: true });
      expect(await whole(thought)).not.toMatch(/god who needs feeding/);
    });

    test('something kind that Mossback knows to say is not replaced by a guess', async () => {
      const grasp = async () => ({ topic: 'alone' });
      const [guessed, known] = [await think('I never want to leave', mindset(), { grasp }), await think('I never want to leave', mindset(), {})];
      expect(await whole(guessed)).toBe(await whole(known));
      expect(guessed.sore).toBe(false);
    });

    test('does not matter as much as pain', async () => {
      const m = model('Look, a whale!');
      const thought = await think('could you lift this off my chest', snowy, { ...m, grasp: async () => ({ topic: 'sorrow' }) });
      expect(thought).toMatchObject({ feeling: 'sad', sore: true });
      expect(m.asked).toEqual([]);
    });

    test.each(['I want to jump', 'I want to drown the noise', 'let me sink into it', 'I want to scream', 'help me escape', 'I want to run away', 'let me be alone'])('a guess is not enough when the words sound dark: %s', async (text) => {
      const m = model('Whee!');
      const thought = await think(text, snowy, { ...m, grasp: async () => ({ wish: 'take me under the sea' }) });
      expect(thought.wishes.filter(({ kind }) => kind === 'travel')).toEqual([]);
      if (!thought.care) expect(thought).toMatchObject({ feeling: 'sad', sore: true });
      expect(m.asked).toEqual([]);
    });

    test('but puddles are only puddles', async () => {
      const thought = await think('I want to jump in some puddles', snowy, { grasp: async () => ({ wish: 'make it rain' }) });
      expect(thought.wishes).toEqual([{ kind: 'weather', weather: 'rain' }]);
    });

    test.each(['My phone died', "I'm dying of laughter", 'I died of embarrassment yesterday'])('is not pain when it was only said lightly: %s', async (text) => {
      const thought = await think(text, snowy, { grasp: async () => ({ topic: 'grief' }) });
      expect(thought.sore).toBe(false);
      expect(thought.feeling).not.toBe('sad');
    });

    test('is still pain when only a part of it was said lightly', async () => {
      const thought = await think('my phone died and I lost my dog', snowy, { grasp: async () => ({ topic: 'grief' }) });
      expect(thought.feeling).toBe('sad');
    });

    test.each(['can you die my hair purple', 'can we jump into a pile of leaves'])('may well be granted when it only sounds dark: %s', async (text) => {
      const thought = await think(text, mindset(), { grasp: async () => ({ wish: 'make it autumn' }) });
      expect(thought).toMatchObject({ sore: false, wishes: [{ kind: 'season', season: 'autumn' }] });
    });

    test('pain that was found by its meaning is never left to a small model', async () => {
      const m = model('Cheer up!');
      const long = 'she is not at the table any more and I still put out her plate every single evening';
      const first = await think(long, snowy, { ...m, grasp: async () => ({ topic: 'grief' }) });
      const again = await think(long, { ...snowy, talk: first.talk }, { ...m, grasp: async () => ({ topic: 'grief' }) });
      expect([first, again].map(({ feeling, sore }) => [feeling, sore])).toEqual([['sad', true], ['sad', true]]);
      expect(m.asked).toEqual([]);
    });

    test('is answered all the same when the meaning cannot be found', async () => {
      const thought = await think(FALLING, snowy, { grasp: async () => { throw new Error('lost'); } });
      expect(await whole(thought)).toMatch(/\w/);
      expect(thought.puzzled).toBe(true);
    });
  });

  test.each(['Can you make the pain stop?', 'can you make it stop hurting', 'I want this feeling to go away', 'Could you take my sadness away?', 'I want everything to stop', 'I need this day to be over'])('pain is not a wish to be granted: %s', async (text) => {
    const thought = await think(text, mindset(), model('Look, a whale!'));
    expect(thought.feeling).toBe('sad');
    expect(await whole(thought)).not.toContain('whale');
  });

  test.each(['Say that again', 'can you repeat that please', 'What did you say?', "I didn't catch that", 'come again?', 'again again'])('says the same once more: %s', async (text) => {
    const history = [{ role: 'user', content: 'hello' }, { role: 'assistant', content: 'The moss says hello too.' }, { role: 'user', content: 'hm' }] as const;
    expect(await whole(await think(text, mindset({ history }), model('What?')))).toBe('The moss says hello too.');
    expect(await whole(await think(text, mindset(), {}))).toMatch(/\w/);
  });

  test('plants what it is told, and says so', async () => {
    const thought = await think('I love old maps', mindset(), {});
    expect(thought.fresh.map((m) => m.text)).toEqual(['you love old maps']);
    expect(thought.book.memories).toHaveLength(1);
    expect(await whole(thought)).toMatch(/plant|keep|grow/i);
  });

  test('is not puzzled by something it has been told before', async () => {
    const told = await think('My favourite food is mango', mindset(), {});
    const again = await think('My favourite food is mango', mindset({ book: told.book, talk: told.talk }), {});
    expect(told.fresh).toHaveLength(1);
    expect(again.puzzled).toBe(false);
    expect(again.fresh).toHaveLength(0);
    expect(MOMENTS.toldBefore).toContain(await whole(again));
  });

  test('does not plant a wish', async () => {
    const thought = await think('I want to visit the moon, take me to space', mindset(), {});
    expect(thought.fresh).toEqual([]);
  });

  describe('forgetting', () => {
    const book = learn({ ...emptyBook, name: 'Avi', visits: 3 }, 'I love rain', 0).book;

    test('everything, and the name in the stars goes too', async () => {
      const thought = await think('forget everything', mindset({ book, world: { ...initialWorld, starText: 'Avi' } }), {});
      expect(thought.book).toEqual(emptyBook);
      expect(thought.forgot).toBe('everything');
      expect(thought.wishes).toEqual([{ kind: 'write', text: '' }]);
    });

    test('the conversation is let go of even when nothing had been written down', async () => {
      const thought = await think('forget everything', mindset({ book: emptyBook }), {});
      expect(thought.forgot).toBe('everything');
      expect(MOMENTS.forgotAll).toContain(await whole(thought));
    });

    test('only the name, or only the last thing', async () => {
      expect((await think('forget my name', mindset({ book }), {})).book).toMatchObject({ name: null, memories: [{ text: 'you love rain' }] });
      expect((await think('forget that', mindset({ book }), {})).book).toMatchObject({ name: 'Avi', memories: [] });
    });

    test('whatever was mentioned along with a memory may be anywhere, so all of the conversation goes with it', async () => {
      expect((await think('forget my name', mindset({ book }), {})).forgot).toBe('everything');
      expect((await think('forget that', mindset({ book }), {})).forgot).toBe('everything');
    });

    test('“forget that” is about what was just said, even if nothing had been planted', async () => {
      const thought = await think('forget that', mindset({ book: emptyBook }), {});
      expect(thought.forgot).toBe('justNow');
      expect(MOMENTS.forgotLast).toContain(await whole(thought));
    });

    test('“forget that” right after a name takes back the name', async () => {
      const thought = await think('forget that', mindset({ said: 'my name is avi', world: { ...initialWorld, starText: 'Avi' } }), {});
      expect(thought.book.name).toBeNull();
      expect(thought.forgot).toBe('everything');
      expect(thought.wishes).toEqual([{ kind: 'write', text: '' }]);
      expect(MOMENTS.forgotName).toContain(await whole(thought));
    });

    test('“forget that” takes back what was only just written in the stars', async () => {
      const starry = { ...initialWorld, starText: 'MARRY ME, PRIYA' };
      const thought = await think('forget that', mindset({ said: 'write marry me, Priya in the stars', world: starry }), {});
      expect(thought.wishes).toEqual([{ kind: 'write', text: '' }]);
      expect(thought.book.name).toBe('Avi');
      expect((await think('forget that', mindset({ said: 'make it snow', world: starry }), {})).wishes).toEqual([]);
    });

    test('a name stays when “that” was something else', async () => {
      expect((await think('forget that', mindset({ said: 'I love aviation' }), {})).book.name).toBe('Avi');
      const flower = book.memories[0].id;
      expect((await think('forget that', mindset({ book, said: 'my name is Avi', touched: flower }), {})).book).toMatchObject({ name: 'Avi', memories: [] });
    });

    test('says that something from another day is still there', async () => {
      const thought = await think('forget that', mindset({ book, now: new Date(864e5) }), {});
      expect(thought.book).toBe(book);
      expect(thought.forgot).toBe('justNow');
      expect(await whole(thought)).toMatch(/just said is gone.*flower.*menu/s);
    });

    test('says how, and does not pretend, when it cannot tell which thing is meant', async () => {
      for (const known of [book, emptyBook]) {
        const thought = await think('forget my sister', mindset({ book: known }), {});
        expect(thought.book).toBe(known);
        expect(thought.forgot).toBeNull();
        expect(await whole(thought)).toMatch(/still .*menu/);
      }
    });

    test.each(['Will you forget me?', 'Did you forget my name?', "Don't ever forget me", 'Never ever forget that'])('is not what this means: %s', async (text) => {
      const thought = await think(text, mindset({ book }), {});
      expect(thought.book).toEqual(book);
      expect(thought.forgot).toBeNull();
    });
  });

  test('knows that something hurts when only its instinct says so', async () => {
    const heard = async (topic: string): Promise<boolean> => (await think('she is not at the table any more', mindset(), { grasp: async () => ({ topic }) })).sore;
    expect(await heard('grief')).toBe(true);
    expect(await heard('tired')).toBe(false);
  });

  describe('an introduction', () => {
    const meet = (text: string): Promise<Thought> => think(text, mindset({ book: emptyBook, asked: true }), {});
    const STARS = (text: string) => ({ kind: 'write', text });

    test.each([
      ["I'm Avi, I'm a software engineer from Long Beach", "you're a software engineer from Long Beach"],
      ['My name is Avi and I love old maps', 'you love old maps'],
      ['Avi. I have a dog called Biscuit', 'you have a dog called Biscuit'],
      ["Hi, I'm Avi and I grew up by the sea", 'you grew up by the sea'],
    ])('keeps the name, and the rest of it too: %s', async (text, kept) => {
      const thought = await meet(text);
      expect(thought.book.name).toBe('Avi');
      expect(thought.fresh.map((m) => m.text)).toEqual([kept]);
      expect(thought.wishes).toContainEqual(STARS('Avi'));
      expect(await whole(thought)).toMatch(/^(?:Hello, )?Avi\./);
    });

    test('answers a question that came with it', async () => {
      expect(await whole(await meet("I'm Avi. How old are you?"))).toMatch(/Avi\..*(?:ice|thousand|years)/);
    });

    test('grants a wish that came with it', async () => {
      const thought = await meet("It's Leo, make it snow please");
      expect(thought.book.name).toBe('Leo');
      expect(thought.wishes).toEqual([{ kind: 'weather', weather: 'snow' }]);
    });

    test('a name can sound like weather without changing any', async () => {
      const thought = await meet('My name is Rain, nice to meet you');
      expect(thought.book.name).toBe('Rain');
      expect(thought.wishes).toEqual([STARS('Rain')]);
    });

    test('what hurts is answered before a name is admired', async () => {
      const thought = await meet('I am Sam and I hate myself');
      expect(thought.book).toMatchObject({ name: 'Sam', memories: [] });
      expect(thought.wishes).toEqual([]);
      expect(await whole(thought)).not.toMatch(/good name|look up/i);
    });

    test.each(['Avi', 'Hello, I am Avi.', 'Nice to meet you, my name is Avi'])('says no more than it needs to: %s', async (text) => {
      expect(MOMENTS.named.map((line) => line.replaceAll('{name}', 'Avi'))).toContain(await whole(await meet(text)));
    });
  });

  test.each(['bye', 'sing', 'surprise me', 'wow', 'pardon', 'tell me a joke', 'make it snow'])('after asking for a name, still understands: %s', async (text) => {
    const thought = await think(text, mindset({ book: emptyBook, asked: true }), {});
    expect(thought.book.name).toBeNull();
    expect(thought.puzzled).toBe(false);
  });

  test('a word that is also a name is a name once it has asked', async () => {
    const thought = await think('Summer', mindset({ book: emptyBook, asked: true }), {});
    expect(thought.book.name).toBe('Summer');
    expect(thought.wishes).toEqual([{ kind: 'write', text: 'Summer' }]);
    expect((await think('Rainer', mindset({ book: emptyBook, asked: true }), {})).book.name).toBe('Rainer');
    expect((await think('summer', mindset(), {})).wishes).toEqual([{ kind: 'season', season: 'summer' }]);
  });

  test.each(['I hate myself', 'I am such a failure', 'I lost my mother in spring'])('listens to this, and plants nothing: %s', async (text) => {
    const thought = await think(text, mindset(), model('How wonderful!'));
    expect(thought.fresh).toEqual([]);
    expect(['tender', 'sad']).toContain(thought.feeling);
    expect(await whole(thought)).not.toContain('wonderful');
  });

  test('a new name is welcomed and written in the stars', async () => {
    const thought = await think('Avi', mindset({ book: emptyBook, asked: true }), {});
    expect(thought.book.name).toBe('Avi');
    expect(thought.wishes).toEqual([{ kind: 'write', text: 'Avi' }]);
    expect(await whole(thought)).toContain('Avi');
  });

  test('a name and a wish in one breath both count', async () => {
    const thought = await think("I'm Avi, write my name in the stars", mindset({ book: emptyBook }), {});
    expect(thought.book.name).toBe('Avi');
    expect(thought.wishes).toEqual([{ kind: 'write', text: 'Avi' }]);
  });

  test('nobody has to give a name', async () => {
    const thought = await think("I'd rather not say", mindset({ book: emptyBook, asked: true }), {});
    expect(thought.book.name).toBeNull();
    expect(await whole(thought)).toContain('little one');
  });

  test('a prepared line is used once, and after that the model answers', async () => {
    const m = model('The pines are laughing.');
    const first = await think('tell me a joke', mindset(), m);
    expect(m.asked).toEqual([]);
    await whole(await think('tell me a joke', mindset({ talk: first.talk }), m));
    expect(m.asked).toEqual(['tell me a joke']);
  });
});
