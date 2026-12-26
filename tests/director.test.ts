import { describe, expect, test } from 'vitest';
import { advance, airOf, type Air } from '../src/world/director';
import { apply, applyAll, initialWorld, type Wish, type World } from '../src/world/state';

const STEP = 1 / 30;
const run = (from: Air, world: World, seconds: number, watch: (a: Air) => void = () => undefined): Air => {
  let air = from;
  for (let t = 0; t < seconds; t += STEP) {
    air = advance(air, world, STEP);
    watch(air);
  }
  return air;
};
const world = (...wishes: Wish[]) => applyAll(initialWorld, wishes);

describe('the director eases the sky towards what was asked', () => {
  test('a settled world stays put', () => {
    const w = world({ kind: 'time', hour: 12 });
    const air = airOf(w);
    const later = run(air, w, 1);
    expect(later.overcast).toBeCloseTo(0, 5);
    expect(Math.abs(later.hour - 12)).toBeLessThan(0.1);
  });

  test('nightfall runs forwards through the evening and arrives within fifteen seconds', () => {
    const hours: number[] = [];
    const air = run(airOf(world({ kind: 'time', hour: 9 })), world({ kind: 'time', hour: 22 }), 15, (a) => hours.push(a.hour));
    expect(hours.some((h) => h > 17 && h < 19)).toBe(true);
    expect(hours.every((h, i) => i === 0 || h >= hours[i - 1] - 1e-6)).toBe(true);
    expect(Math.abs(air.hour - 22)).toBeLessThan(0.4);
  });

  test('morning after night comes round past midnight', () => {
    const hours: number[] = [];
    const air = run(airOf(world({ kind: 'time', hour: 22 })), world({ kind: 'time', hour: 7 }), 15, (a) => hours.push(a.hour));
    expect(hours.some((h) => h > 23 || h < 1)).toBe(true);
    expect(Math.abs(air.hour - 7)).toBeLessThan(0.4);
  });

  test('a small step back in time does not take a whole day', () => {
    const hours: number[] = [];
    run(airOf(world({ kind: 'time', hour: 8 })), world({ kind: 'time', hour: 7 }), 10, (a) => hours.push(a.hour));
    expect(Math.max(...hours)).toBeLessThan(8.2);
  });

  test('rain soaks the ground, which dries slowly afterwards', () => {
    const rainy = world({ kind: 'weather', weather: 'rain' });
    const wet = run(airOf(initialWorld), rainy, 14);
    expect(wet.rain).toBeGreaterThan(0.6);
    expect(wet.wet).toBeGreaterThan(0.8);
    const after = run(wet, apply(rainy, { kind: 'weather', weather: 'clear' }), 6);
    expect(after.rain).toBeLessThan(0.15);
    expect(after.wet).toBeGreaterThan(0.3);
  });

  test('snow gathers rather than appearing, and melts in spring', () => {
    const snowy = world({ kind: 'weather', weather: 'snow' });
    const early = run(airOf(initialWorld), snowy, 3);
    expect(early.snow).toBeLessThan(0.4);
    const late = run(early, snowy, 30);
    expect(late.snow).toBeGreaterThan(0.85);
    expect(run(late, apply(snowy, { kind: 'season', season: 'spring' }), 40).snow).toBeLessThan(0.05);
  });

  test('season weights always add up to one', () => {
    const autumn = world({ kind: 'season', season: 'autumn' });
    run(airOf(initialWorld), autumn, 12, (a) => expect(a.season.reduce((s, v) => s + v, 0)).toBeCloseTo(1, 5));
  });

  test('realms fade in one at a time', () => {
    const air = run(airOf(initialWorld), world({ kind: 'travel', realm: 'space' }), 20);
    expect(air.space).toBeGreaterThan(0.95);
    expect(air.sea).toBeLessThan(0.01);
  });
});
