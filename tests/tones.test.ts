import { describe, expect, test } from 'vitest';
import { bubble, chirp, cricket, pluck, purr, WHALE_RATE, whaleSong } from '../src/audio/tones';

const RATE = 24000;
const peakOf = (sound: Float32Array): number => sound.reduce((most, v) => Math.max(most, Math.abs(v)), 0);

/** Rises through zero per second, which for a clean low call is close to its pitch. */
const crossingsPerSecond = (sound: Float32Array, rate: number): number => {
  let count = 0;
  for (let i = 1; i < sound.length; i++) if (sound[i - 1] < 0 && sound[i] >= 0) count++;
  return (count * rate) / sound.length;
};

describe('sounds drawn by hand', () => {
  const sounds: readonly (readonly [string, Float32Array])[] = [
    ['a bird', chirp(RATE, 2)], ['a bubble', bubble(RATE, 3)], ['a plucked note', pluck(RATE)], ['a cricket', cricket(RATE, 4)], ['a whale', whaleSong(5)],
  ];

  test.each(sounds)('%s can be heard, does not clip, and never clicks at either end', (_, sound) => {
    expect(peakOf(sound)).toBeGreaterThan(0.2);
    expect(peakOf(sound)).toBeLessThanOrEqual(1);
    expect(Math.abs(sound[0])).toBeLessThan(0.02);
    expect(Math.abs(sound[sound.length - 1])).toBeLessThan(0.02);
  });

  test('a purr is low, and nobody hears where it begins again', () => {
    const sound = purr(RATE);
    expect(peakOf(sound)).toBeGreaterThan(0.3);
    expect(peakOf(sound)).toBeLessThanOrEqual(1);
    expect(crossingsPerSecond(sound, RATE)).toBeLessThan(220);
    const steps = sound.slice(1).map((v, i) => Math.abs(v - sound[i]));
    const seam = Math.abs(sound[0] - sound[sound.length - 1]);
    expect(seam).toBeLessThanOrEqual(Math.max(...steps));
  });

  test('no two whale songs are the same, and the same seed sings the same one', () => {
    expect(whaleSong(1)).toEqual(whaleSong(1));
    expect(whaleSong(1).length).not.toBe(whaleSong(2).length);
  });

  test('a whale sings long and low', () => {
    for (const seed of [1, 2, 3, 4]) {
      const song = whaleSong(seed);
      expect(song.length / WHALE_RATE).toBeGreaterThan(4);
      expect(song.length / WHALE_RATE).toBeLessThan(16);
      expect(crossingsPerSecond(song, WHALE_RATE)).toBeLessThan(700);
    }
  });
});
