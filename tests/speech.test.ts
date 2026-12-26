import { describe, expect, test } from 'vitest';
import { reckon } from '../src/mind/reckon';
import { SentenceStream, spoken } from '../src/mind/sentences';
import { wasNothing } from '../src/voice/ears';
import { Listener, type Phrase } from '../src/voice/listener';

describe('sentences', () => {
  test('come out whole as soon as they are finished', () => {
    const s = new SentenceStream(3);
    expect(s.push('The moss is ')).toEqual([]);
    expect(s.push('soft here. And the')).toEqual(['The moss is soft here.']);
    expect(s.push(' rain… is slow! ')).toEqual(['And the rain… is slow!']);
    expect(s.finish()).toEqual([]);
  });

  test('keep the unfinished end, closed properly', () => {
    const s = new SentenceStream(3);
    s.push('I remember. The ice was');
    expect(s.finish()).toEqual([]);
    const t = new SentenceStream(3);
    t.push('Only wind and stone');
    expect(t.finish()).toEqual(['Only wind and stone.']);
  });

  test('stop at the limit', () => {
    const s = new SentenceStream(2);
    expect(s.push('One is here. Two is here. Three is here. ')).toEqual(['One is here.', 'Two is here.']);
    expect(s.full).toBe(true);
  });

  test('do not break at titles or decimals', () => {
    const s = new SentenceStream(3);
    expect(s.push('Mr. Owl is 3.5 years old. Yes. ')).toEqual(['Mr. Owl is 3.5 years old.', 'Yes.']);
  });

  test('lose stage directions, markup and emoji', () => {
    expect(spoken('*blinks slowly* (sighs) **Hello**, little one 🐢.')).toBe('Hello, little one.');
    expect(spoken('Mossback: The rain is kind.')).toBe('The rain is kind.');
  });
});

describe('arithmetic, counted in ferns', () => {
  test.each([
    ['What is 17 times 6?', 102],
    ["what's 12 + 30", 42],
    ['how much is 9 divided by 2', 4.5],
    ['what is a hundred minus 1', null],
    ['what is 5 divided by 0', null],
    ['I am 25', null],
  ])('%s', (text, answer) => expect(reckon(text)).toBe(answer));

  test.each([
    ['plus', 15], ['+', 15],
    ['minus', 9], ['-', 9],
    ['times', 36], ['x', 36], ['*', 36], ['×', 36], ['multiplied by', 36],
    ['divided by', 4], ['/', 4], ['÷', 4],
  ])('12 %s 3', (work, answer) => expect(reckon(`What is 12 ${work} 3?`)).toBe(answer));
});

describe('noticing when someone speaks', () => {
  const FRAME = 512;
  const RATE = 16000;
  const tone = (level: number) => Float32Array.from({ length: FRAME }, (_, i) => Math.sin(i * 0.3) * level);
  const play = (listener: Listener, seconds: number, level: number) => {
    const heard: Phrase[] = [];
    for (let t = 0; t < seconds; t += FRAME / RATE) {
      const said = listener.push(tone(level));
      if (said) heard.push(said);
    }
    return heard;
  };

  test('returns a whole phrase once it is over', () => {
    const listener = new Listener(RATE);
    expect(play(listener, 1, 0.002)).toHaveLength(0);
    expect(play(listener, 1.2, 0.2)).toHaveLength(0);
    expect(listener.hearing).toBe(true);
    const [phrase] = play(listener, 1.2, 0.002);
    expect(phrase.sound.length / RATE).toBeGreaterThan(1.2);
    expect(phrase.sound.length / RATE).toBeLessThan(2.4);
    expect(phrase.voiced).toBeGreaterThan(1.1);
    expect(phrase.voiced).toBeLessThan(1.4);
    expect(listener.hearing).toBe(false);
  });

  test('ignores a click', () => {
    const listener = new Listener(RATE);
    play(listener, 1, 0.002);
    play(listener, 0.08, 0.3);
    expect(play(listener, 1.5, 0.002)).toHaveLength(0);
  });

  test('gets used to a noisy room', () => {
    const listener = new Listener(RATE);
    play(listener, 6, 0.03);
    expect(listener.hearing).toBe(false);
    play(listener, 1, 0.25);
    expect(listener.hearing).toBe(true);
  });

  test('does not listen for ever', () => {
    const listener = new Listener(RATE);
    play(listener, 0.5, 0.002);
    expect(play(listener, 25, 0.2).length).toBeGreaterThan(0);
  });
});

describe('telling words from noises', () => {
  const RATE = 16000;
  const FRAME = 512;
  /** What the listener makes of a sound this long, with the silence it always adds around it. */
  const voicedIn = (seconds: number): number => {
    const listener = new Listener(RATE);
    const push = (level: number, length: number): Phrase | null => {
      let last: Phrase | null = null;
      for (let t = 0; t < length; t += FRAME / RATE) last = listener.push(new Float32Array(FRAME).fill(level)) ?? last;
      return last;
    };
    push(0.001, 1);
    push(0.2, seconds);
    return push(0.001, 1.2)?.voiced ?? 0;
  };

  test('a breath written down as "you" is nothing, however much silence follows it', () => {
    expect(wasNothing('You', voicedIn(0.3))).toBe(true);
    expect(wasNothing('Hmm.', voicedIn(0.3))).toBe(true);
  });
  test('the same word said properly counts', () => expect(wasNothing('Thank you.', voicedIn(0.7))).toBe(false));
  test('a short answer counts', () => {
    expect(wasNothing('No.', voicedIn(0.3))).toBe(false);
    expect(wasNothing('42', voicedIn(0.6))).toBe(false);
  });
  test('punctuation alone never counts', () => expect(wasNothing('...', 3)).toBe(true));
});
