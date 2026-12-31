import { describe, expect, test } from 'vitest';
import { Phrasing } from '../src/voice/phrasing';

const RATE = 48000;
const tone = (seconds: number, strength = 0.3): Float32Array => Float32Array.from({ length: Math.round(RATE * seconds) }, (_, i) => strength * Math.sin((2 * Math.PI * 150 * i) / RATE));
const silence = (seconds: number): Float32Array => new Float32Array(Math.round(RATE * seconds));
const phrase = (...pieces: readonly Float32Array[]): Phrasing => {
  const phrasing = new Phrasing(RATE);
  pieces.forEach((piece) => phrasing.add(piece));
  return phrasing;
};

describe('finding room for a pause', () => {
  test('stops between two words, and keeps the one that has only begun', () => {
    const phrasing = phrase(tone(0.3), silence(0.1), tone(0.2));
    expect(phrasing.takeWords().length / RATE).toBeCloseTo(0.35, 2);
    expect(phrasing.seconds).toBeCloseTo(0.25, 2);
  });

  test('gives nothing away while the first word has not ended', () => {
    expect(phrase(tone(0.5)).takeWords()).toHaveLength(0);
  });

  test('a breath between two words is quiet enough, although it is not silent', () => {
    expect(phrase(tone(0.3), tone(0.05, 0.02), tone(0.2)).takeWords().length / RATE).toBeCloseTo(0.325, 2);
  });

  test('a moment too short to notice is not a pause', () => {
    expect(phrase(tone(0.3), silence(0.008), tone(0.2)).takeWords()).toHaveLength(0);
  });

  test('finds the pause however small the pieces are that it comes in', () => {
    const whole = [tone(0.3), silence(0.1), tone(0.2)].flatMap((p) => Array.from(p));
    const phrasing = new Phrasing(RATE);
    for (let at = 0; at < whole.length; at += 700) phrasing.add(Float32Array.from(whole.slice(at, at + 700)));
    expect(phrasing.takeWords().length / RATE).toBeCloseTo(0.35, 2);
  });

  test('a word that begins right after everything was taken stays whole', () => {
    const phrasing = phrase(tone(0.3), silence(0.1));
    phrasing.takeAll();
    phrasing.add(silence(0.03));
    phrasing.add(tone(0.2));
    expect(phrasing.takeWords().length / RATE).toBeLessThanOrEqual(0.03);
    phrasing.add(silence(0.1));
    phrasing.add(tone(0.1));
    expect(phrasing.takeWords().length / RATE, 'and the next pause is found as well').toBeCloseTo(0.25, 1);
  });

  test('knows a gap between two words from the short silence inside one, as before the d in "hundred"', () => {
    const phrasing = phrase(tone(0.3), silence(0.12), tone(0.2), silence(0.03), tone(0.2));
    expect(phrasing.takeUpToGap().length / RATE).toBeCloseTo(0.36, 2);
    expect(phrasing.takeUpToGap(), 'there is no other gap yet').toHaveLength(0);
    expect(phrasing.takeWords().length / RATE, 'but the short silence can still be found').toBeCloseTo(0.275, 2);
  });

  test('loses nothing and repeats nothing, however it is taken', () => {
    const sound = Float32Array.from([tone(0.3), silence(0.1), tone(0.2), silence(0.05), tone(0.1)].flatMap((p) => Array.from(p)));
    const phrasing = new Phrasing(RATE);
    const heard: number[] = [];
    for (let at = 0; at < sound.length; at += 1920) {
      phrasing.add(sound.slice(at, at + 1920));
      heard.push(...phrasing.takeWords());
    }
    heard.push(...phrasing.takeAll());
    expect(Float32Array.from(heard)).toEqual(sound);
    expect(phrasing.seconds).toBe(0);
  });
});
