import { describe, expect, test } from 'vitest';
import { apply, applyAll, describeWorld, hush, initialWorld, type Wish, type World } from '../src/world/state';

const after = (...wishes: Wish[]) => applyAll(initialWorld, wishes);

describe('wishes change the world', () => {
  test('the original world is never modified', () => {
    const frozen = Object.freeze({ ...initialWorld, wonders: Object.freeze({ ...initialWorld.wonders }) });
    expect(() => apply(frozen, { kind: 'summon', wonder: 'whale', on: true })).not.toThrow();
    expect(frozen.wonders.whale).toBe(false);
  });

  test('named hours move the sun', () => {
    expect(after({ kind: 'time', hour: 23 }).hour).toBe(23);
    expect(after({ kind: 'time', hour: 25 }).hour).toBe(1);
  });

  test('snow brings winter with it, and rain melts winter into spring', () => {
    const snowy = after({ kind: 'weather', weather: 'snow' });
    expect(snowy.season).toBe('winter');
    expect(apply(snowy, { kind: 'weather', weather: 'rain' }).season).toBe('spring');
  });

  test('summer sun stops the snow', () => {
    const summer = after({ kind: 'weather', weather: 'snow' }, { kind: 'season', season: 'summer' });
    expect(summer.weather).toBe('clear');
  });

  test('things that need the dark bring the night, and leave an existing night alone', () => {
    expect(after({ kind: 'summon', wonder: 'aurora', on: true }).hour).toBe(22);
    const late = after({ kind: 'time', hour: 2 }, { kind: 'summon', wonder: 'aurora', on: true });
    expect(late.hour).toBe(2);
    expect(after({ kind: 'write', text: 'AVI' }).hour).toBe(22);
  });

  test('dismissing the aurora does not turn day into night', () => {
    const noon = after({ kind: 'time', hour: 12 }, { kind: 'summon', wonder: 'aurora', on: false });
    expect(noon.hour).toBe(12);
  });

  test('star writing is trimmed to what the sky can hold', () => {
    expect(after({ kind: 'write', text: '  hello   there ' }).starText).toBe('hello there');
    expect(after({ kind: 'write', text: 'x'.repeat(80) }).starText).toHaveLength(24);
    expect(after({ kind: 'write', text: 'hi' }, { kind: 'write', text: '' }).starText).toBeNull();
  });

  test('clearing the sky needs clear weather to see the stars', () => {
    const storm = after({ kind: 'weather', weather: 'storm' }, { kind: 'write', text: 'AVI' });
    expect(storm.weather).toBe('clear');
  });

  test('only so many saplings fit on one shell', () => {
    const many = applyAll(initialWorld, Array.from({ length: 40 }, () => ({ kind: 'grow' }) as const));
    expect(many.saplings).toBe(12);
  });

  test('calm puts everything back to a clear, quiet day', () => {
    const calm = after({ kind: 'weather', weather: 'storm' }, { kind: 'summon', wonder: 'whale', on: true }, { kind: 'calm' });
    expect(calm.weather).toBe('clear');
    expect(Object.values(calm.wonders).some(Boolean)).toBe(false);
  });
});

test('hushing the sky takes away what is loud, and nothing else', () => {
  const loud = after({ kind: 'summon', wonder: 'fireworks', on: true }, { kind: 'summon', wonder: 'fireflies', on: true });
  expect(hush(loud).wonders).toMatchObject({ fireworks: false, fireflies: true });
  expect(hush(after({ kind: 'weather', weather: 'storm' })).weather).toBe('cloudy');
  expect(hush(after({ kind: 'weather', weather: 'snow' })).weather).toBe('snow');
});

describe('the world can be put into words for the storyteller', () => {
  test('counts the trees that were planted', () => {
    expect(describeWorld(initialWorld)).not.toContain('tree');
    expect(describeWorld(after({ kind: 'grow' }))).toContain('a young tree');
    expect(describeWorld(after({ kind: 'grow' }, { kind: 'grow' }, { kind: 'grow' }))).toContain('3 young trees');
  });

  test('names the hour, season, weather and any wonders', () => {
    const words = describeWorld(after({ kind: 'time', hour: 23 }, { kind: 'weather', weather: 'snow' }, { kind: 'summon', wonder: 'whale', on: true }));
    expect(words).toMatch(/night/);
    expect(words).toMatch(/winter/);
    expect(words).toMatch(/snow/);
    expect(words).toMatch(/whale/);
  });
});

describe('travelling between realms', () => {
  test('somewhere to go on the shell is somewhere to come down to', () => {
    const above: World = { ...initialWorld, view: 'fly', realm: 'space' };
    expect(apply(above, { kind: 'visit', place: 'pond' })).toEqual({ ...above, view: 'stand' });
  });

  test('the island can leave for space or the sea and come home', () => {
    const away = after({ kind: 'travel', realm: 'space' });
    expect(away.realm).toBe('space');
    expect(describeWorld(away)).toContain('space');
    expect(apply(away, { kind: 'travel', realm: 'sky' }).realm).toBe('sky');
  });

  test('asking for weather, a season or an hour comes back to the sky, where those exist', () => {
    const under = after({ kind: 'travel', realm: 'sea' });
    expect(apply(under, { kind: 'weather', weather: 'rain' }).realm).toBe('sky');
    expect(apply(under, { kind: 'season', season: 'autumn' }).realm).toBe('sky');
    expect(apply(under, { kind: 'time', hour: 9 }).realm).toBe('sky');
  });

  test('wonders that suit a realm appear there, the rest bring you home', () => {
    const under = after({ kind: 'travel', realm: 'sea' });
    expect(apply(under, { kind: 'summon', wonder: 'whale', on: true }).realm).toBe('sea');
    expect(apply(under, { kind: 'summon', wonder: 'rainbow', on: true }).realm).toBe('sky');
    const away = after({ kind: 'travel', realm: 'space' });
    expect(apply(away, { kind: 'write', text: 'HELLO' })).toMatchObject({ realm: 'space', starText: 'HELLO' });
    expect(apply(under, { kind: 'write', text: 'HELLO' }).realm).toBe('sky');
  });

  test('leaving on a journey clears the weather but keeps the hour for the way back', () => {
    const away = after({ kind: 'weather', weather: 'storm' }, { kind: 'travel', realm: 'space' });
    expect(away.weather).toBe('clear');
    expect(away.hour).toBe(initialWorld.hour);
  });
});
