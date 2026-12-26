import { describe, expect, test } from 'vitest';
import { luminance } from '../src/shared/color';
import { keyLight, paletteAt, sunDirection, weathered } from '../src/world/palette';

describe('the colour of the hour', () => {
  test('midnight wraps round without a jump', () => {
    const before = paletteAt(23.999);
    const after = paletteAt(0.001);
    before.zenith.forEach((c, i) => expect(c).toBeCloseTo(after.zenith[i], 3));
  });

  test('noon is brighter than dusk, and dusk is brighter than midnight', () => {
    const light = (h: number) => luminance(paletteAt(h).horizon);
    expect(light(12)).toBeGreaterThan(light(19.3));
    expect(light(19.3)).toBeGreaterThan(light(0));
  });

  test('stars show at night and hide by day', () => {
    expect(paletteAt(23).stars).toBeGreaterThan(0.9);
    expect(paletteAt(12).stars).toBe(0);
  });

  test('golden hour is warmer than noon', () => {
    const warmth = (h: number) => paletteAt(h).sun[0] / paletteAt(h).sun[2];
    expect(warmth(17.8)).toBeGreaterThan(warmth(12) * 1.5);
  });
});

describe('where the light comes from', () => {
  test('the sun rises at six and sets at eighteen', () => {
    expect(sunDirection(5)[1]).toBeLessThan(0);
    expect(sunDirection(7)[1]).toBeGreaterThan(0);
    expect(sunDirection(12)[1]).toBeGreaterThan(0.6);
    expect(sunDirection(19)[1]).toBeLessThan(0);
  });

  test('it always falls on the side of the face the visitor can see', () => {
    for (let hour = 6; hour <= 18; hour += 0.5) expect(sunDirection(hour)[2]).toBeGreaterThan(0.1);
  });

  test('the moon takes over at night, and neither is ever below the horizon', () => {
    for (let hour = 0; hour < 24; hour += 0.25) {
      const light = keyLight(hour);
      expect(Math.hypot(...light.direction)).toBeCloseTo(1, 5);
      if (light.strength > 0.01) expect(light.direction[1]).toBeGreaterThan(0);
    }
    expect(keyLight(0).isMoon).toBe(true);
    expect(keyLight(12).isMoon).toBe(false);
  });
});

describe('weather tints the sky', () => {
  test('a storm darkens the day and dims the sun', () => {
    const clear = paletteAt(12);
    const storm = weathered(clear, { overcast: 1, storm: 1, mist: 0 });
    expect(luminance(storm.zenith)).toBeLessThan(luminance(clear.zenith));
    expect(storm.sunPower).toBeLessThan(clear.sunPower * 0.4);
  });

  test('clear weather leaves the palette as it was', () => {
    const clear = paletteAt(9);
    expect(weathered(clear, { overcast: 0, storm: 0, mist: 0 })).toEqual(clear);
  });
});
