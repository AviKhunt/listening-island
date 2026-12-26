import { describe, expect, test } from 'vitest';
import { hear } from '../src/mind/wishes';
import { initialWorld, MAX_STAR_TEXT, type Wish, type World } from '../src/world/state';

const ears = (text: string, name: string | null = 'Avi', world: World = initialWorld) => hear(text, { name, world, chance: () => 0 });
const wishes = (text: string, name?: string | null, world?: World) => ears(text, name, world).wishes;

const weather = (w: string) => ({ kind: 'weather', weather: w }) as Wish;
const season = (s: string) => ({ kind: 'season', season: s }) as Wish;
const summon = (wonder: string, on = true) => ({ kind: 'summon', wonder, on }) as Wish;
const time = (hour: number) => ({ kind: 'time', hour }) as Wish;
const write = (text: string) => ({ kind: 'write', text }) as Wish;
const travel = (realm: string) => ({ kind: 'travel', realm }) as Wish;
const view = (v: string) => ({ kind: 'view', view: v }) as Wish;
const visit = (place: string) => ({ kind: 'visit', place }) as Wish;
const grow: Wish = { kind: 'grow' };
const sing: Wish = { kind: 'sing' };
const calm: Wish = { kind: 'calm' };

describe('hearing what the visitor wishes for', () => {
  test.each<[string, Wish[]]>([
    ['Make it snow', [weather('snow')]],
    ['Can you make it rain, please?', [weather('rain')]],
    ['Let there be a thunderstorm!', [weather('storm')]],
    ['Bring in some fog', [weather('mist')]],
    ['Clear the sky', [weather('clear')]],
    ['Stop the rain', [weather('clear')]],
    ['I want it to be sunny', [weather('clear')]],
    ['let the snow fall', [weather('snow')]],
    ['snow please', [weather('snow')]],
    ['Show me the northern lights', [summon('aurora')]],
    ['Could we have a meteor shower?', [summon('meteors')]],
    ['fireworks!', [summon('fireworks')]],
    ['No more fireworks', [summon('fireworks', false)]],
    ['Send the whale away', [summon('whale', false)]],
    ['Bring the whale and some lanterns', [summon('whale'), summon('lanterns')]],
    ['give me a rainbow', [summon('rainbow')]],
    ['Turn it to autumn', [season('autumn')]],
    ['Can it be spring?', [season('spring')]],
    ['make it fall', [season('autumn')]],
    ['make it night', [time(22)]],
    ['I want to see the sunset', [time(18.3)]],
    ['Bring back the morning', [time(8)]],
    ['Show me the stars', [time(22)]],
    ['Can you make it 3 pm', [time(15)]],
    ['Set the time to 6:30 am', [time(6.5)]],
    ['Make it less dark', [time(10)]],
    ["It's too dark", [time(10)]],
    ['It is too bright for me', [time(18.6)]],
    ['make it darker', [time(18.6)]],
    ['Could you turn the sun off for a while?', [time(22)]],
    ['turn off the sun', [time(22)]],
    ['Put the sun out', [time(22)]],
    ['Turn the lights off, please', [time(22)]],
    ['no more sun', [time(22)]],
    ['Turn the rain off', [weather('clear')]],
    ['turn the sun back on', [weather('clear')]],
    ['Turn the lights on', [time(10)]],
    ['Stop the sun from setting', []],
    ['Let me see the sun without clouds', [weather('clear')]],
    ['Turn the northern lights off', [summon('aurora', false)]],
    ['Let me see you at night', [time(22), view('fly')]],
    ['Plant a tree', [grow]],
    ['Plant three trees right here', [grow, grow, grow]],
    ['Plant a constructor tree', [grow]],
    ['Step back and let me see all of you', [view('fly')]],
    ['How big are you?', [view('fly')]],
    ['Show me all of you', [view('fly')]],
    ['Show yourself, please', [view('fly')]],
    ['What do you look like?', [view('fly')]],
    ['Can I see your whole body', [view('fly')]],
    ['I want to look at you from outside', [view('fly')]],
    ['Put me down', [view('stand')]],
    ['Take me to space', [travel('space')]],
    ['can we fly to the moon', [travel('space')]],
    ["Let's go under the sea", [travel('sea')]],
    ['Dive into the ocean', [travel('sea')]],
    ['Take me home', [travel('sky'), view('stand')]],
    ['Sing me a song', [sing]],
    ['stop everything', [calm]],
    ['Make it snow at night', [weather('snow'), time(22)]],
    ['Take me to the pond', [visit('pond')]],
    ['Can I see the fish?', [visit('pond')]],
    ['Where is the pond?', [visit('pond')]],
    ["Let's walk to the lake", [visit('pond')]],
    ['Show me the big tree', [visit('tree')]],
    ['I want to see the great tree', [visit('tree')]],
    ['take me up the hill', [visit('tree')]],
    ['Can we go into the forest?', [visit('tree')]],
    ['Show me your face', [visit('face')]],
    ['Come closer', [visit('face')]],
    ['Let me look into your eyes', [visit('face')]],
    ['take me back to you', [visit('face')]],
    ['Plant a tree by the pond', [grow]],
    ['I want to see a tree grow', [grow]],
  ])('%s', (text, expected) => {
    expect(wishes(text)).toEqual(expected);
  });

  test.each<[string, Wish[]]>([
    ['thunder and lightning', [weather('storm')]],
    ['shooting stars!', [summon('meteors')]],
    ['Some rain would be nice', [weather('rain')]],
    ['It would be lovely if it snowed', [weather('snow')]],
    ['it would be nice to see a rainbow', [summon('rainbow')]],
    ['it should be night', [time(22)]],
    ['more light', [time(10)]],
    ['wake the sun', [weather('clear')]],
    ['end the night', [time(10)]],
    ['I want better weather', [weather('clear')]],
    ['it is raining too much', [weather('clear')]],
    ['There is too much fog', [weather('clear')]],
    ['it is too cloudy', [weather('clear')]],
    ["it's too cold here", [season('summer')]],
    ['make it a bit warmer', [season('summer')]],
    ['I am too hot', [season('winter')]],
    ['I miss summer', [season('summer')]],
    ['I miss the snow', [weather('snow')]],
    ['I have never seen the northern lights', [summon('aurora')]],
    ["I've never seen snow before", [weather('snow')]],
    ['Is there a whale?', [summon('whale')]],
    ['Have you got any whales here?', [summon('whale')]],
    ['do you have fireflies', [summon('fireflies')]],
    ["let's go swimming", [travel('sea')]],
    ['I want to swim', [travel('sea')]],
    ['make the sky pink', [time(18.3)]],
    ['aurora borealis', [summon('aurora')]],
    ['paper lanterns please', [summon('lanterns')]],
    ['space', [travel('space')]],
    ['Outer space, please', [travel('space')]],
    ['underwater', [travel('sea')]],
    ['under the sea', [travel('sea')]],
    ['fly', [view('fly')]],
    ['let us fly', [view('fly')]],
    ['blue hour', [time(19.2)]],
    ['A rainy day, please', [weather('rain')]],
    ['I would love an orange sky', [time(18.3)]],
    ['make the clouds glow pink', [weather('cloudy'), time(18.3)]],
    ['make the leaves turn red', [season('autumn')]],
    ['can you paint the forest in red and orange', [season('autumn')]],
    ['make the trees bloom', [season('spring')]],
    ['let the cherry trees blossom', [season('spring')]],
    ['I want a perfect cloudless sky', [weather('clear')]],
    ['turn on the big light', [time(10)]],
    ['dim the lights', [time(18.6)]],
    ['can you fly me to another planet', [travel('space')]],
    ['I want to fly past Saturn', [travel('space')]],
    ['do something about the rain', [weather('clear')]],
    ['could you bring back the day', [time(10)]],
    ['day please', [time(10)]],
    ['let us watch the sun go down', [time(18.3)]],
    ['I want to see the sun come up', [time(6.4)]],
    ['light some paper lamps', [summon('lanterns')]],
    ['let glowing paper balloons fly up', [summon('lanterns')]],
    ['make the forest go red and gold', [season('autumn')]],
    ['can you make it warm enough for shorts', [season('summer')]],
    ['let some stars race across the sky', [summon('meteors')]],
    ['make a star fall down', [summon('meteors')]],
    ['I want it to feel like July', [season('summer')]],
    ['make it look like December', [season('winter')]],
    ['make me fly', [view('fly')]],
    ['let me see you from above', [view('fly')]],
    ['I want to go down', [view('stand')]],
    ['can we go back down', [view('stand')]],
    ['plant something for me', [grow]],
    ['show me the whole turtle', [view('fly')]],
    ['Can I see the whole island?', [view('fly')]],
    ['go back to the island', [view('stand')]],
    ['take me to the sea', [travel('sea')]],
    ['I want to live next to the sea', []],
    ['I would love a house close to the ocean', []],
  ])('also when nobody quite asks for it: %s', (text, expected) => {
    expect(wishes(text)).toEqual(expected);
  });

  test.each<[string, Wish[]]>([
    ['clear the fog', [weather('clear')]],
    ['Can you clear the mist?', [weather('clear')]],
    ['clear up the storm', [weather('clear')]],
    ['lift the fog', [weather('clear')]],
    ['Chase the clouds away', [weather('clear')]],
    ['part the clouds', [weather('clear')]],
    ['melt all the snow', [weather('clear')]],
    ['no snow please', [weather('clear')]],
    ['No rain', [weather('clear')]],
    ['less fog', [weather('clear')]],
    ['get the clouds out of the way', [weather('clear')]],
    ['enough snow for today', [weather('clear')]],
    ['no fireworks please', [summon('fireworks', false)]],
    ['lights off', [time(22)]],
    ['heavier rain', [weather('rain')]],
    ['wrap everything in mist', [weather('mist')]],
    ['I want to see how big you are', [view('fly')]],
  ])('takes away what should go, instead of bringing it: %s', (text, expected) => {
    expect(wishes(text)).toEqual(expected);
  });

  test.each(["I don't like the rain", 'I hate this rain', 'We are tired of all this rain', "I don't want any rain", 'I am so sick of the rain', "I can't stand the rain"])('a complaint is only a wish while there is something to complain about: %s', (text) => {
    expect(wishes(text, 'Avi', { ...initialWorld, weather: 'rain' })).toEqual([weather('clear')]);
    expect(wishes(text)).toEqual([]);
  });

  test('the same goes for whatever flies by', () => {
    const lively = { ...initialWorld, wonders: { ...initialWorld.wonders, fireworks: true } };
    expect(wishes("I don't like fireworks", 'Avi', lively)).toEqual([summon('fireworks', false)]);
    expect(wishes("I don't like fireworks")).toEqual([]);
  });

  test.each<[string, Partial<World>, Wish[]]>([
    ['make the fog disappear', { weather: 'mist' }, [weather('clear')]],
    ['I want the snow to be over', { weather: 'snow' }, [weather('clear')]],
    ['make the whale go away', {}, [summon('whale', false)]],
    ['make the lanterns vanish', {}, [summon('lanterns', false)]],
    ['I want winter to end', { season: 'winter' }, [season('spring')]],
    ['no more autumn, please', { season: 'autumn' }, [season('winter')]],
    ['I am tired of summer', { season: 'summer' }, [season('autumn')]],
    ['I want winter to end', { season: 'summer' }, [season('spring')]],
    ['I hate winter', { season: 'winter' }, [season('spring')]],
    ['I hate winter', { season: 'summer' }, []],
    ['I have had enough of the rain', { weather: 'rain' }, [weather('clear')]],
    ['I want the night to be over', { hour: 22 }, [time(10)]],
    ['I want this night to end', { hour: 22 }, [time(10)]],
  ])('knows what should end: %s, with %o', (text, now, expected) => {
    expect(wishes(text, 'Avi', { ...initialWorld, ...now })).toEqual(expected);
  });

  test('whatever flies by can be told to stop, as well as the weather', () => {
    const lively: World = { ...initialWorld, weather: 'rain', wonders: { ...initialWorld.wonders, fireworks: true, whale: true } };
    expect(wishes('make them stop', 'Avi', lively)).toEqual([weather('clear'), summon('whale', false), summon('fireworks', false)]);
    expect(wishes('make them stop')).toEqual([]);
  });

  test.each(['take me back', 'get me out of here', 'I want to leave', 'can we leave now?', "let's go", 'can we leave space', 'get me out of the water'])('somebody who is far away has had enough of it: %s', (text) => {
    expect(wishes(text, 'Avi', { ...initialWorld, realm: 'sea' })).toEqual([travel('sky'), view('stand')]);
    expect(wishes(text)).toEqual([]);
  });

  test('takes no longer over a sentence full of spaces', () => {
    const started = performance.now();
    wishes(`write ${' '.repeat(4000)}in the${' '.repeat(4000)}x`);
    expect(performance.now() - started).toBeLessThan(200);
  });

  test.each<[string, Wish[]]>([
    ["let's go back", []],
    ['I want to go back', []],
    ['can we go back now?', []],
    ['back to the clouds', [weather('cloudy')]],
  ])('somebody who is far away wants to go home: %s', (text, alreadyThere) => {
    expect(wishes(text, 'Avi', { ...initialWorld, realm: 'space' })).toEqual([travel('sky'), view('stand')]);
    expect(wishes(text)).toEqual(alreadyThere);
  });

  test('going back to a season is not going home', () => {
    expect(wishes('can we go back to winter', 'Avi', { ...initialWorld, realm: 'space' })).toEqual([season('winter')]);
  });

  test.each(['make it stop', 'Stop it!', 'can you make this stop please'])('is about whatever is falling, if anything is: %s', (text) => {
    expect(wishes(text, 'Avi', { ...initialWorld, weather: 'rain' })).toEqual([weather('clear')]);
    expect(wishes(text)).toEqual([]);
  });

  test.each<[string, string]>([
    ['Write my name in the stars', 'Avi'],
    ['write "Hello world" in the sky', 'Hello world'],
    ['Can you spell Mossback with the stars?', 'Mossback'],
    ['Write happy birthday Maya', 'happy birthday Maya'],
    ['in the stars, write good luck', 'good luck'],
    ['Draw a heart in the sky', '♥'],
    ['write your name in the stars', 'Mossback'],
  ])('%s', (text, expected) => {
    expect(wishes(text)).toEqual([write(expected)]);
  });

  test.each(['Write something in the stars', 'write a message in the sky', 'Can you write anything up in the stars?', 'spell a word in the stars please'])('chooses the words itself when nobody else does: %s', (text) => {
    const [wish] = wishes(text);
    expect(wish).toMatchObject({ kind: 'write' });
    expect((wish as { readonly text: string }).text.length).toBeLessThanOrEqual(MAX_STAR_TEXT);
    expect((wish as { readonly text: string }).text).not.toMatch(/something|message|anything|word/i);
  });

  test('asks for a name it does not know instead of writing nothing', () => {
    expect(ears('write my name in the stars', null)).toEqual({ wishes: [], needsName: true });
  });

  test.each(['amaze me', 'wow me', 'blow my mind', 'do your best trick', 'Do something cool', 'show me something I will never forget'])('leaves it to Mossback: %s', (text) => {
    expect(wishes(text)).toMatchObject([{ kind: 'summon', on: true }]);
  });

  test.each(['make it sunny', 'I want sunshine', 'bring back the sun', 'A sunny day, please'])('there is no sunshine at night, so it has to become day: %s', (text) => {
    expect(wishes(text, 'Avi', { ...initialWorld, hour: 22 })).toEqual([weather('clear'), time(10)]);
  });

  test('a surprise is something that is not already there', () => {
    const [first] = wishes('surprise me');
    expect(first?.kind).toBe('summon');
    const busy = { ...initialWorld, wonders: { ...initialWorld.wonders, [(first as { wonder: string }).wonder]: true } };
    expect(wishes('surprise me', 'Avi', busy)).not.toEqual([first]);
  });

  test.each([
    'I love the rain',
    'It rained all day in California',
    'Do you like snow?',
    'Good morning',
    'Good night, Mossback',
    'My name is Autumn',
    'I failed my interview and it feels like a storm',
    "Don't make it rain",
    'Have you ever seen a whale?',
    'What is your favourite season?',
    'I work in the space industry',
    'Tell me a story about the moon',
    'Please tell me about the first snow',
    'I had a terrible night',
    'My dog is called Storm',
    'I fell down yesterday',
    'Summer was hard for me',
    'I want to cry',
    'Can you see the whale?',
    'I write software',
    'Will you remember me?',
    'I play the piano',
    'Write it in the stars',
    'Can you write that down?',
    'Call me tonight',
    'See you tomorrow morning',
    "I'll see you in the morning",
    'Talk to you tonight, Mossback',
    'Meet me in winter',
    'Do you like fish?',
    'I went to a lake once',
    'I climbed a tree today',
    'What a big tree',
    'Your eyes are beautiful',
    'Do you ever close your eyes?',
    'Is there rain in space?',
    'Are there whales in the ocean?',
    'I have never seen my dad in the rain',
    'I miss my dog',
    'Do you have a name?',
    'Do you have friends?',
    'Is there anybody else?',
    'That would be nice',
    'It would be nice to see my dad tonight',
    'I have too much work',
    'I drank too much last night',
    'I want to stop eating at night',
    'It was too cold yesterday',
    'My coffee is too hot',
    'Wake me up in the morning',
    'Can you swim?',
    'I am back at the office',
    'There is no snow in California',
    'I have no clouds in my life',
    "I don't like my job",
    'I hate Mondays',
    'I am tired of everything',
    "Don't clear the fog",
    'Can you make the pain stop?',
    'I want everything to stop',
    'Can you stay with me tonight?',
    'I need this day to be over',
    'What a sunny day',
    'It is a rainy day here',
    'Have a nice day',
    'Can I come back another day?',
    'I want a day off',
    'Can you come home with me?',
    'I wish I could start over',
    'Do something with your life',
    'I am never bored in the rain',
    // Everyday sentences, with a word in them that could be a wish
    'I need to water the plants',
    'I need to water the flowers',
    'I want to put the roses in water',
    'Let me dive into work',
    'I want to dive into my homework',
    'I need a coffee in the morning',
    'I need my morning coffee',
    'I would like a glass of wine in the evening',
    'I want to go for a run in the afternoon',
    'I need to see a doctor in the morning',
    'I want to see my mother this evening',
    'I need to leave at 5 pm',
    'Can you wake me up at 7 am?',
    'I need a night off',
    'I need some sleep at night',
    'Can you stay all night?',
    'I want to fall asleep',
    'I want to fall in love',
    'I need everything to fall into place',
    'I need an internship next summer',
    'I want to travel this summer',
    'I want to visit my family for spring break',
    'I want to buy something special for my wife',
    'I need something cool to drink',
    'I need to land a job',
    'I want to fly to Paris',
    'I need to move my files to the cloud',
    'I want to be a cloud engineer',
    'I need dark chocolate',
    'I need a lighter',
    'I want to buy a lighter jacket',
    'I want to pour some tea',
    'I need to clear up my desk',
    'I want to buy flowers for my mother',
    'can we have some water from above',
    'I have an exam in January',
    'It feels like December in here',
    'I need to go down to the shop',
    '',
  ])('leaves the world alone: %s', (text) => {
    expect(wishes(text)).toEqual([]);
  });
});
