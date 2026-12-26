import { describe, expect, test } from 'vitest';
import { breathe } from '../src/shared/breathe';
import { MURMUR_RATE, murmur, syllablesIn } from '../src/voice/murmur';

const peak = (pcm: Float32Array) => pcm.reduce((m, v) => Math.max(m, Math.abs(v)), 0);

describe('murmuring, the voice that needs no download', () => {
  test.each([['moss', 1], ['forest', 2], ['Hello, little one.', 5], ['', 0]])('counts syllables in "%s"', (text, n) => {
    expect(syllablesIn(text)).toBe(n);
  });

  test('longer sentences take longer to say, at an old turtle’s pace', async () => {
    const short = (await murmur('Hello.', 1)).length / MURMUR_RATE;
    const long = (await murmur('Hello, little one. I have carried this forest a long way.', 1)).length / MURMUR_RATE;
    expect(short).toBeGreaterThan(0.4);
    expect(long).toBeGreaterThan(short * 3);
    expect(long).toBeLessThan(6);
  });

  test('is audible, never clips, and starts and ends in silence', async () => {
    const pcm = await murmur('The moss is soft here, and the rain is slow.', 2);
    expect(peak(pcm)).toBeGreaterThan(0.25);
    expect(peak(pcm)).toBeLessThanOrEqual(1);
    expect(Math.abs(pcm[0])).toBeLessThan(0.01);
    expect(Math.abs(pcm.at(-1) ?? 1)).toBeLessThan(0.01);
    expect(pcm.every(Number.isFinite)).toBe(true);
  });

  test('leaves room for other things between syllables', async () => {
    const order: string[] = [];
    const hum = murmur('Eleven thousand years is a long time to listen.', 3).then(() => order.push('hum'));
    await breathe();
    order.push('picture');
    await hum;
    expect(order).toEqual(['picture', 'hum']);
  });
});
