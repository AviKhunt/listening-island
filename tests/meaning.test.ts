import { describe, expect, test } from 'vitest';
import { TOPICS } from '../src/mind/lines';
import { LONGINGS } from '../src/mind/longings';
import { closest, EXAMPLES } from '../src/mind/meaning';
import { hear } from '../src/mind/wishes';
import { initialWorld } from '../src/world/state';

const towards = (degrees: number): readonly number[] => [Math.cos((degrees * Math.PI) / 180), Math.sin((degrees * Math.PI) / 180)];

describe('what somebody means', () => {
  const known = [
    { meaning: { topic: 'age' }, vector: towards(0) },
    { meaning: { topic: 'food' }, vector: towards(90) },
    { meaning: { wish: 'make it snow' }, vector: towards(60) },
    { meaning: {}, vector: towards(-30) },
  ];

  test('is the topic with the most similar example', () => {
    expect(closest(towards(20), known, false)).toEqual({ topic: 'age' });
    expect(closest(towards(80), known, false)).toEqual({ topic: 'food' });
  });

  test('is only a wish when something is asked for', () => {
    expect(closest(towards(62), known, true)).toEqual({ wish: 'make it snow' });
    expect(closest(towards(62), known, false)).toEqual({ topic: 'food' });
    expect(closest(towards(85), known, true)).toEqual({ topic: 'food' });
  });

  test('can also be known to be nothing of the kind', () => {
    expect(closest(towards(-25), known, true)).toEqual({});
    expect(closest(towards(-25), known, false)).toEqual({ topic: 'age' });
  });

  test('is unknown when nothing comes close', () => {
    expect(closest(towards(-140), known, true)).toEqual({});
    expect(closest(towards(180), known, false)).toEqual({});
  });

  test('pain has to be a little nearer than anything else', () => {
    const examples = [{ meaning: { topic: 'sorrow' }, vector: towards(0) }, { meaning: { topic: 'rain' }, vector: towards(180) }];
    expect(closest(towards(60), examples, false)).toEqual({});
    expect(closest(towards(57), examples, false)).toEqual({ topic: 'sorrow' });
    expect(closest(towards(120), examples, false)).toEqual({ topic: 'rain' });
  });

  describe('sounds like danger', () => {
    const cries = [180, 188, 196].map((degrees) => ({ meaning: { danger: true }, vector: towards(degrees) }));
    const alike = [150, 155].map((degrees) => ({ meaning: {}, vector: towards(degrees) }));
    const all = [...known, ...cries, ...alike];

    test('when the sentences of people in danger are the nearest by far, asked or not', () => {
      expect(closest(towards(186), all, false)).toEqual({ danger: true });
      expect(closest(towards(186), all, true)).toEqual({ danger: true });
    });

    test('is in doubt when it could be either, whatever else it may mean', () => {
      expect(closest(towards(169), all, false)).toEqual({ danger: true });
      expect(closest(towards(166), all, false)).toEqual({ doubt: true });
      const near = { meaning: { topic: 'food' }, vector: towards(140) };
      expect(closest(towards(166), [...all, near], false)).toEqual({ topic: 'food', doubt: true });
    });

    test('but not when something harmless is about as near', () => {
      expect(closest(towards(160), all, false)).toEqual({});
      expect(closest(towards(160), all, true)).toEqual({});
    });

    test('and nothing changes for everything else', () => {
      expect(closest(towards(20), all, false)).toEqual({ topic: 'age' });
      expect(closest(towards(62), all, true)).toEqual({ wish: 'make it snow' });
    });

    test('in more ways than one, and next to a good many harmless ones', () => {
      expect(EXAMPLES.filter(({ meaning }) => meaning.danger).length).toBeGreaterThan(50);
      const texts = EXAMPLES.map(({ text }) => text.toLowerCase());
      expect(texts.filter((text, i) => texts.indexOf(text) !== i)).toEqual([]);
    });
  });

  test('always leads to a topic that has something to say', () => {
    const topics = new Set(TOPICS.map((t) => t.id));
    expect(EXAMPLES.length).toBeGreaterThan(20);
    expect(EXAMPLES.filter(({ meaning: { topic } }) => topic !== undefined && !topics.has(topic))).toEqual([]);
  });

  test.each(Object.keys(LONGINGS))('always leads to a wish that can be granted: %s', (wish) => {
    expect(hear(wish, { name: null, world: initialWorld, chance: () => 0 }).wishes).not.toEqual([]);
  });
});
