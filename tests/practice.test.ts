import { describe, expect, test, vi } from 'vitest';
import { needsCare } from '../src/mind/care';
import { adviceOn, duration, factsOf, reviewOf } from '../src/practice/advice';
import { commandIn, endedWith, practiceIn } from '../src/practice/asking';
import { habitsIn, showing } from '../src/practice/habits';
import { lightsBetween } from '../src/practice/lights';
import { measure, silencesIn, wordsIn, type Piece, type Report } from '../src/practice/measure';
import { Practice, type PracticeView } from '../src/practice/practice';
import { nextQuestion } from '../src/practice/questions';
import type { Wish } from '../src/world/state';

const spoken = (text: string, from: number, to: number): Piece => ({ text, spoken: { from, to } });
const typed = (text: string): Piece => ({ text, spoken: null });
const report = (changed: Partial<Report> = {}): Report => ({ words: 160, seconds: 70, pace: 137, silence: 1, habits: [], ...changed });

describe('asking to practice', () => {
  test.each([
    'Practice an interview', 'I want to practice for my interview.', 'Can you help me prepare for a job interview?', 'Interview me', 'Can we do a mock interview?', 'Let’s practise an interview, please.',
    'Mossback, ask me an interview question', 'Help me practice for my interview tomorrow', 'I would like to rehearse an interview', 'Practice', 'Can we practice?', 'I want to practice with you',
  ])('%s: an interview', (text) => expect(practiceIn(text)).toBe('interview'));

  test.each(['Practice a talk', 'I need to practice my speech', 'Can I rehearse my presentation?', 'Listen to my pitch', 'I want to practice my wedding toast', 'Help me practice speaking', 'Let me practice my talk'])(
    '%s: a talk', (text) => expect(practiceIn(text)).toBe('talk'));

  test.each([
    'I had an interview today', 'My interview went badly', 'I am scared of my interview tomorrow', 'I practice the piano every day', 'Do you practice speaking when nobody is here?', 'Tell me a story about a speech',
    'I need to prepare for talking to my mom about the divorce', 'I have to prepare for a talk with my boss about being bullied', 'Talk to me', 'Listen to the rain', 'Listen to me', 'She practices law',
  ])('%s: only conversation', (text) => expect(practiceIn(text)).toBeNull());
});

describe('telling a partner what to do', () => {
  test.each([
    ['I am done', 'done'], ["I'm done.", 'done'], ['Okay, that’s it.', 'done'], ['That is all, thank you.', 'done'], ['Finished!', 'done'],
    ['Once more', 'again'], ['Let me try again', 'again'], ['Let me try that again.', 'again'], ['One more time', 'again'],
    ['Next question', 'next'], ['Skip this one', 'next'], ['Another question, please', null], ['Next', 'next'],
    ['Stop practicing', 'stop'], ['Stop', 'stop'], ['End the interview', 'stop'],
  ] as const)('%s', (text, command) => expect(commandIn(text)).toBe(command));

  test.each(['I am done with being afraid of code reviews', 'That is all we had, so we built the rest', 'The next question was how to test it', 'Stop signs were the hardest thing to detect', 'We tried it again and again'])(
    'an answer is not an order: %s', (text) => {
      expect(commandIn(text)).toBeNull();
      expect(endedWith(text)).toBeNull();
    });

  test('"that is it" at the end of an answer ends it, and is not part of it', () => {
    expect(endedWith('And that is how we saved the release. That’s it.')).toBe('And that is how we saved the release.');
    expect(endedWith('We shipped it in March, and I’m done.')).toBe('We shipped it in March.');
  });
});

describe('in the middle of an answer, where a breath may leave a word on its own', () => {
  test.each(['And then quit.', 'And leave.', 'Leave.', 'End.', 'Stop.', 'And next.', 'Then next.', 'Skip it.', 'And the end.', 'And done.', 'So, finished.', 'Again.', 'Once more.'])(
    '%s is part of it', (text) => expect(commandIn(text, true)).toBeNull());

  test.each([
    ['I am done.', 'done'], ['Okay, that’s it.', 'done'], ['That is all, thank you.', 'done'], ['Stop practicing', 'stop'], ['Okay, stop the interview.', 'stop'], ['Next question', 'next'], ['Skip this question, please', 'next'],
    ['Let me try again.', 'again'], ['Let me start over.', 'again'],
  ] as const)('%s is not', (text, command) => expect(commandIn(text, true)).toBe(command));

  test.each(['I had one rule, finished.', 'We only had a weekend, and that is all,', 'It was a small team, and that is all', 'That was the end. Done'])('%s goes on', (text) => expect(endedWith(text)).toBeNull());
});

describe('questions', () => {
  test('begin with the usual one, and come round only after all the others', () => {
    let asked: readonly string[] = [];
    for (let n = 0; n < 24; n++) asked = [...asked, nextQuestion(asked, () => (n * 0.37) % 1)];
    expect(asked[0]).toBe('Tell me about yourself.');
    expect(new Set(asked.slice(0, 12)).size).toBe(12);
    expect(new Set(asked.slice(12)).size).toBe(12);
    asked.slice(1).forEach((question, i) => expect(question).not.toBe(asked[i]));
  });
  test('never ask for nothing, whatever chance says', () => expect(nextQuestion(['Tell me about yourself.'], () => 1)).toEqual(expect.any(String)));
});

describe('measuring', () => {
  const pieces = [spoken('I build the parts of a website that nobody sees, and I like it when they are fast.', 2, 8), spoken('Last year I made a search page answer in a tenth of a second.', 11, 16)];

  test('counts words the way people do', () => {
    expect(wordsIn('I’ve cut it by 3.5 seconds, front-end and all.')).toBe(9);
    expect(wordsIn('… , .')).toBe(0);
  });

  test('takes the time from the first sound to the last, with the pauses in between', () => {
    const measured = measure(pieces);
    expect(measured.seconds).toBe(14);
    expect(measured.pace).toBe(Math.round((measured.words / 14) * 60));
    expect(measured.silence).toBe(3);
    expect(silencesIn(pieces)).toEqual([0, 3]);
  });

  test('does not guess a pace from a few words, or from typed ones', () => {
    expect(measure([spoken('I am a baker.', 0, 1.2)])).toMatchObject({ seconds: 1.2, pace: null });
    expect(measure([...pieces, typed('And I bake.')])).toMatchObject({ seconds: null, pace: null });
    expect(measure([])).toEqual({ words: 0, seconds: null, pace: null, silence: 0, habits: [] });
  });
});

describe('words somebody leans on', () => {
  test('are found when they come up again and again, the worst first', () => {
    const habits = habitsIn('Basically I led the team, you know, and basically we shipped it. It was basically, you know, a big step.');
    expect(habits).toEqual([{ words: 'basically', count: 3 }, { words: 'you know', count: 2 }]);
  });

  test('are left alone where they mean something', () => {
    expect(habitsIn('What kind of team? This kind of team. Do you know Java? As you know, you know how it ends. I like tea, and I like the sea.')).toEqual([]);
  });

  test('are found between commas', () => expect(habitsIn('It was, like, a very hard week, and, like, nobody slept.')).toEqual([{ words: 'like', count: 2 }]));

  test('can be shown in what was said, without changing a letter of it', () => {
    const text = 'Basically, İ mean it. We basically won.';
    const shown = showing(text, habitsIn(text));
    expect(shown.map((piece) => piece.text).join('')).toBe(text);
    expect(shown.filter(({ isHabit }) => isHabit).map((piece) => piece.text)).toEqual(['Basically', 'basically']);
  });
});

describe('what Mossback says about it', () => {
  test('says lengths the way people do', () => {
    expect([1, 42, 60, 61, 125].map(duration)).toEqual(['1 second', '42 seconds', '1 minute', '1 minute and 1 second', '2 minutes and 5 seconds']);
  });

  test.each([
    ['a short answer wants an example', report({ seconds: 12 }), /example/],
    ['a long one should leave something out', report({ seconds: 200 }), /long for one answer/],
    ['a quick one needs breaths', report({ pace: 195 }), /breath/],
    ['a habit is named and counted', report({ habits: [{ words: 'basically', count: 4 }] }), /“basically” four times/],
    ['a long silence is allowed', report({ silence: 7.2 }), /7 seconds\. That is allowed/],
    ['a good answer is left alone', report(), /change nothing/],
    ['typed words are judged by their number', report({ seconds: null, pace: null, words: 12 }), /example/],
  ])('%s', (_, measured, advice) => expect(adviceOn(measured, 'interview')).toMatch(advice));

  test('a talk may be as short or as long as it likes', () => {
    [5, 600].forEach((seconds) => expect(adviceOn(report({ seconds }), 'talk')).toMatch(/change nothing/));
  });

  test('does not praise or measure what it could not hear', () => expect(reviewOf(measure([]), 'interview')).toMatch(/did not catch/));

  test('puts a second try next to the first', () => {
    const facts = factsOf(report({ pace: 140, seconds: 80 }), report({ pace: 171, seconds: 80.2 }));
    expect(facts.find(({ name }) => name === 'Pace')).toEqual({ name: 'Pace', value: '140 words a minute', note: '31 fewer than last time' });
    expect(facts.find(({ name }) => name === 'Length')?.note).toBe('the same as last time');
    expect(factsOf(report(), null).some(({ note }) => note?.includes('last time'))).toBe(false);
  });
});

describe('the sky while somebody speaks', () => {
  test('lights up step by step, and every light comes once', () => {
    const all = Array.from({ length: 200 }, (_, second) => lightsBetween(second, second + 1)).flat();
    expect(all.map((wish) => wish.kind === 'summon' && wish.wonder)).toEqual(['fireflies', 'lanterns', 'aurora', 'meteors']);
    expect(lightsBetween(0, 70)).toHaveLength(3);
  });
});

/** An island that says everything at once, unless it is told to wait. */
function setting() {
  const seen: (PracticeView | null)[] = [];
  const lit: Wish[] = [];
  const lines: string[] = [];
  const counts: number[] = [];
  const written = { settled: Promise.resolve() };
  const speech = { over: Promise.resolve() };
  const microphone = { now: 0 };
  const hush = vi.fn();
  const mayBeGrave = vi.fn(async (text: string) => /pills/.test(text));
  const practice = new Practice({
    say: async (text) => { lines.push(text); await speech.over; },
    hush,
    mayBeGrave,
    now: () => microphone.now,
    settled: () => written.settled,
    show: (view) => void seen.push(view),
    counted: (words) => void counts.push(words),
    light: (wishes) => void lit.push(...wishes),
    chance: () => 0,
  });
  return { practice, seen, lit, lines, counts, written, speech, microphone, hush, mayBeGrave, states: () => seen.map((view) => view?.state ?? null) };
}
const rest = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
const ANSWER = [spoken('I am a software engineer, and I build the parts of a website that nobody ever sees.', 0, 8), spoken('Last year I made a search page answer in a tenth of a second, and people noticed.', 9, 34)];

describe('practicing', () => {
  test('asks, listens without a word, and then says what it heard', async () => {
    const { practice, lines, states, seen, counts } = setting();
    await practice.begin('interview');
    expect(lines[0]).toMatch(/Tell me about yourself\.$/);
    expect(practice.listening).toBe(true);
    ANSWER.forEach((piece) => expect(practice.hear(piece)).toBe(true));
    expect(lines).toHaveLength(1);
    expect(practice.hear(typed('I am done'))).toBe(true);
    await rest();
    expect(states()).toEqual(['asking', 'listening', 'measuring', 'review']);
    expect(lines[1]).toMatch(/^You spoke for 34 seconds/);
    expect(counts, 'they can see that they are heard').toEqual([17, 34]);
    expect(seen.at(-1)).toMatchObject({ report: { words: 34, seconds: 34 }, pieces: ANSWER });
  });

  test('ends even if "done" was heard as a name, but lets Don introduce himself', async () => {
    const { practice, states } = setting();
    await practice.begin('interview');
    practice.hear(spoken('I am Don.', 0, 1));
    expect(practice.listening).toBe(true);
    practice.hear(ANSWER[1]);
    practice.hear(spoken('I am Don', 35, 36));
    await rest();
    expect(states().at(-1)).toBe('review');
  });

  test('waits for the last words to be written down', async () => {
    const { practice, written, seen, microphone } = setting();
    await practice.begin('talk');
    let settle = (): void => undefined;
    written.settled = new Promise((resolve) => (settle = resolve));
    practice.hear(ANSWER[0]);
    microphone.now = 35;
    practice.hear(typed('I am done'));
    practice.hear(ANSWER[1]);
    settle();
    await rest();
    expect(seen.at(-1)).toMatchObject({ state: 'review', pieces: ANSWER });
  });

  test('asks the same thing once more, and compares', async () => {
    const { practice, seen, lines } = setting();
    await practice.begin('interview');
    ANSWER.forEach((piece) => practice.hear(piece));
    practice.hear(typed('I am done'));
    await rest();
    practice.hear(typed('Once more'));
    await rest();
    expect(lines.at(-1)).toMatch(/Tell me about yourself\.$/);
    ANSWER.forEach((piece) => practice.hear(piece));
    practice.hear(typed('That’s it.'));
    await rest();
    const view = seen.at(-1);
    expect(view?.state === 'review' && view.facts[0].note).toBe('the same as last time');
  });

  test('goes on to another question, and forgets the last answer', async () => {
    const { practice, seen } = setting();
    await practice.begin('interview');
    practice.hear(ANSWER[0]);
    practice.hear(typed('Next question'));
    await rest();
    practice.hear(ANSWER[1]);
    practice.hear(typed('I am done'));
    await rest();
    expect(seen.at(-1)).toMatchObject({ pieces: [ANSWER[1]], before: null });
    expect(seen.at(-1)?.question).not.toBe('Tell me about yourself.');
  });

  test('somebody who types does not have to wait until the question was read out', async () => {
    const { practice, speech } = setting();
    speech.over = new Promise(() => undefined);
    void practice.begin('interview');
    practice.hear(typed('I am a baker, and I get up at three.'));
    expect(practice.listening).toBe(true);
  });

  test('stops when it is told to, and whatever was under way with it', async () => {
    const { practice, seen, lines } = setting();
    const beginning = practice.begin('interview');
    practice.hear(typed('Stop practicing'));
    await beginning;
    expect(practice.active).toBe(false);
    expect(seen.at(-1)).toBeNull();
    expect(lines.at(-1)).toMatch(/I keep nothing/);
    expect(practice.hear(typed('Make it snow'))).toBe(false);
  });

  test('ends without a word when something more important was said', async () => {
    const { practice, seen, lines } = setting();
    await practice.begin('interview');
    practice.leave();
    expect(seen.at(-1)).toBeNull();
    expect(lines).toHaveLength(1);
    practice.leave();
    expect(seen.filter((view) => view === null)).toHaveLength(1);
  });

  test('a sentence with a pause in the middle is still one sentence', async () => {
    const { practice } = setting();
    await practice.begin('talk');
    practice.hear(typed('Some days I want to'));
    expect(needsCare(practice.completing('kill myself'))).toBe(true);
  });

  test('after the review the island can be talked to again', async () => {
    const { practice } = setting();
    await practice.begin('talk');
    practice.hear(typed('I am done'));
    await rest();
    expect(practice.choices).toEqual(['Let me try again', 'Stop practicing']);
    expect(practice.hear(typed('Make it snow'))).toBe(false);
  });

  test('a forgotten microphone does not listen for ever', async () => {
    const { practice, seen } = setting();
    await practice.begin('talk');
    for (let n = 0; n < 70; n++) practice.hear(spoken('And another thing.', n * 14, n * 14 + 14));
    await rest();
    expect(seen.at(-1)?.state).toBe('review');
  });

  test('the sky begins in the last light and brightens with every sentence', async () => {
    const { practice, lit } = setting();
    await practice.begin('talk');
    expect(lit).toContainEqual({ kind: 'time', hour: 19.4 });
    ANSWER.forEach((piece) => practice.hear(piece));
    expect(lit.filter((wish) => wish.kind === 'summon')).toHaveLength(2);
  });

  describe('words that arrive late, because it takes a while to write them down', () => {
    test('do not reach the conversation after somebody has stopped', async () => {
      const { practice, microphone } = setting();
      await practice.begin('interview');
      microphone.now = 9;
      practice.hear(typed('Stop practicing'));
      expect(practice.active).toBe(false);
      expect(practice.hear(ANSWER[0]), 'said before').toBe(true);
      expect(practice.hear(spoken('Make it snow', 9.5, 11)), 'said after').toBe(false);
    });

    test('are not counted as part of the next answer', async () => {
      const { practice, microphone, seen, counts } = setting();
      await practice.begin('interview');
      microphone.now = 35;
      practice.hear(typed('Next question'));
      expect(practice.hear(ANSWER[1])).toBe(true);
      await rest();
      expect(practice.hear(ANSWER[1])).toBe(true);
      expect(counts).toEqual([]);
      practice.hear(spoken('My greatest strength is that I measure first.', 40, 44));
      practice.hear(typed('I am done'));
      await rest();
      expect(seen.at(-1)).toMatchObject({ report: { words: 8 } });
    });

    test('whoever goes on talking after "I am done" is not talking to the island', async () => {
      const { practice, microphone, written, speech, states, seen } = setting();
      await practice.begin('interview');
      practice.hear(ANSWER[0]);
      let settle = (): void => undefined;
      written.settled = new Promise((resolve) => (settle = resolve));
      microphone.now = 10;
      practice.hear(spoken('I am done.', 9, 10));
      expect(practice.hear(spoken('Was that all right?', 11, 12)), 'while the last words are written down').toBe(true);
      let finish = (): void => undefined;
      speech.over = new Promise((resolve) => (finish = resolve));
      settle();
      await rest();
      expect(states().at(-1)).toBe('review');
      expect(seen.at(-1)).toMatchObject({ pieces: [ANSWER[0]] });
      expect(practice.hear(spoken('I hope so.', 13, 14)), 'before the review was read out').toBe(true);
      microphone.now = 20;
      finish();
      await rest();
      expect(practice.hear(spoken('Make it snow.', 21, 22))).toBe(false);
    });

    test('saying it twice does no harm', async () => {
      const { practice, states, lines } = setting();
      await practice.begin('interview');
      practice.hear(ANSWER[0]);
      practice.hear(typed('I am done'));
      practice.hear(typed('I am done'));
      await rest();
      expect(practice.hear(typed('I am done'))).toBe(true);
      expect(states()).toEqual(['asking', 'listening', 'measuring', 'review']);
      expect(lines).toHaveLength(2);
    });
  });

  test('a word that is spoken before the question does not swallow the question', async () => {
    const { practice, speech, hush, states } = setting();
    speech.over = new Promise(() => undefined);
    void practice.begin('interview');
    expect(practice.hear(spoken('Okay.', 1, 1.5))).toBe(true);
    practice.hear(typed('I am done'));
    expect(states()).toEqual(['asking']);
    expect(practice.choices).toEqual(['Stop practicing']);
    expect(hush).not.toHaveBeenCalled();
    practice.hear(typed('I am a baker, and I get up at three.'));
    expect(hush).toHaveBeenCalledOnce();
  });

  test('somebody who loses the thread can begin again', async () => {
    const { practice, lines, counts, seen } = setting();
    await practice.begin('interview');
    practice.hear(ANSWER[0]);
    practice.hear(spoken('Let me start over.', 9, 10));
    await rest();
    expect(lines.at(-1)).toMatch(/Tell me about yourself\.$/);
    expect(seen.at(-1)).toMatchObject({ state: 'listening', before: null });
    expect(counts).toEqual([17]);
  });

  test('a doubt does not interrupt anybody, but the review remembers it', async () => {
    const { practice, states, seen } = setting();
    await practice.begin('talk');
    practice.hear(spoken('And then I took all the pills.', 0, 3));
    practice.hear(ANSWER[1]);
    await rest();
    expect(states()).toEqual(['asking', 'listening']);
    practice.hear(typed('I am done'));
    await rest();
    expect(seen.at(-1)).toMatchObject({ state: 'review', mayBeGrave: true });
    practice.hear(typed('Let me try again'));
    await rest();
    practice.hear(ANSWER[0]);
    practice.hear(typed('I am done'));
    await rest();
    expect(seen.at(-1)).toMatchObject({ state: 'review', mayBeGrave: false });
  });

  test('nothing may distract somebody until there is a review', async () => {
    const { practice } = setting();
    expect(practice.busy).toBe(false);
    await practice.begin('talk');
    expect(practice.busy).toBe(true);
    practice.hear(typed('I am done'));
    await rest();
    expect(practice.busy).toBe(false);
  });

  test('engineers may talk about their work', () => {
    ['I had to kill the process on the server.', 'We were killing it that quarter.', 'The deadline was killing us.', 'I killed the job and restarted it.'].forEach((text) => expect(needsCare(text), text).toBe(false));
  });
});

vi.setConfig({ testTimeout: 10_000 });
