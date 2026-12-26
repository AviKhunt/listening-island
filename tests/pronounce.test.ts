import { describe, expect, test } from 'vitest';
import { forTheEar } from '../src/voice/pronounce';

describe('words the voice would read wrongly', () => {
  test.each([
    ['Avi.', 'Ahvi.'],
    ['Look west, Avi.', 'Look west, Ahvi.'],
    ["avi's tree", "Ahvi's tree"],
  ])('spells it the way it sounds: %s', (text, spoken) => {
    expect(forTheEar(text)).toBe(spoken);
  });

  test.each(['A good name.', 'Aviation is for birds.', 'Ava, look up.', 'You said constructor.', 'Avi\u0301, look up.', ''])('leaves everything else alone: %s', (text) => {
    expect(forTheEar(text)).toBe(text);
  });
});
