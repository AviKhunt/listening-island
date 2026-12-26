import { describe, expect, test } from 'vitest';
import { describePicture } from '../src/app/picture';
import { apply, initialWorld } from '../src/world/state';

describe('the picture in words', () => {
  test('keeps the secret until it is out', () => {
    expect(describePicture(initialWorld, false)).toMatch(/^The island: /);
    expect(describePicture(initialWorld, false)).not.toMatch(/turtle|head/i);
    expect(describePicture(initialWorld, true)).toMatch(/turtle/);
  });

  test('says where it is seen from', () => {
    const outside = apply(initialWorld, { kind: 'view', view: 'fly' });
    expect(describePicture(outside, true)).toMatch(/whole turtle/);
    expect(describePicture(outside, true)).not.toBe(describePicture(initialWorld, true));
  });

  test('says what the weather is doing either way', () => {
    const snowing = apply(initialWorld, { kind: 'weather', weather: 'snow' });
    [true, false].forEach((awake) => expect(describePicture(snowing, awake)).toContain('snow falling'));
  });
});
