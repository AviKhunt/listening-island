import { describe, expect, test } from 'vitest';
import { Deepen } from '../src/voice/deepen';
import { Resampler } from '../src/voice/resample';

const RATE = 24000;
const tone = (hz: number, seconds: number, rate = RATE) => Float32Array.from({ length: seconds * rate }, (_, i) => Math.sin((2 * Math.PI * hz * i) / rate) * 0.5);
/** How much of one frequency there is (Goertzel). */
const strength = (pcm: Float32Array, hz: number, rate = RATE) => {
  let [re, im] = [0, 0];
  pcm.forEach((v, i) => { re += v * Math.cos((2 * Math.PI * hz * i) / rate); im += v * Math.sin((2 * Math.PI * hz * i) / rate); });
  return (Math.hypot(re, im) * 2) / pcm.length;
};

describe('making a voice enormous', () => {
  test('adds a layer an octave below and keeps the voice itself', () => {
    const out = new Deepen(RATE).process(tone(200, 1));
    expect(strength(out, 100)).toBeGreaterThan(0.04);
    expect(strength(out, 200)).toBeGreaterThan(0.35);
    expect(strength(out, 330)).toBeLessThan(0.05);
  });

  test('leaves the sounds that tell words apart almost to the voice itself', () => {
    const out = new Deepen(RATE).process(tone(1800, 1));
    expect(strength(out, 1800) / strength(out, 900)).toBeGreaterThan(30);
  });

  test('sounds the same however the sound is cut into pieces', () => {
    const voice = tone(150, 0.5);
    const whole = new Deepen(RATE).process(voice);
    const inParts = new Deepen(RATE);
    const parts = [0, 1000, 1001, 7000].map((from, i, all) => inParts.process(voice.slice(from, all[i + 1] ?? voice.length)));
    const joined = Float32Array.from(parts.flatMap((p) => [...p]));
    expect(joined.length).toBe(whole.length);
    expect(joined.every((v, i) => Math.abs(v - whole[i]) < 1e-6)).toBe(true);
  });

  test('never grows past full scale', () => {
    const loud = tone(120, 0.5).map((v) => v * 2);
    expect(new Deepen(RATE).process(loud).every((v) => Math.abs(v) <= 1)).toBe(true);
  });
});

describe('changing the sample rate', () => {
  test.each([48000, 44100])('from %i to 16000 keeps the pitch and the length', (rate) => {
    const resampler = new Resampler(rate, 16000);
    const sound = tone(300, 1, rate);
    const parts: number[] = [];
    for (let i = 0; i < sound.length; i += 128) parts.push(...resampler.process(sound.subarray(i, i + 128)));
    const out = Float32Array.from(parts);
    expect(Math.abs(out.length - 16000)).toBeLessThan(4);
    expect(strength(out, 300, 16000)).toBeGreaterThan(0.45);
  });

  test('slowing a voice down lowers it, with no seams between pieces', () => {
    const resampler = new Resampler(RATE * 0.84, 48000);
    const sound = tone(200, 1);
    const parts: number[] = [];
    for (let i = 0; i < sound.length; i += 1920) parts.push(...resampler.process(sound.subarray(i, i + 1920)));
    const out = Float32Array.from(parts);
    expect(out.length / 48000).toBeCloseTo(1 / 0.84, 2);
    expect(strength(out, 168, 48000)).toBeGreaterThan(0.45);
    const jump = out.slice(1).reduce((m, v, i) => Math.max(m, Math.abs(v - out[i])), 0);
    expect(jump).toBeLessThan(0.02);
  });

  test('sound too high to be kept does not come back as something else', () => {
    const out = new Resampler(48000, 16000).process(tone(15000, 1, 48000));
    expect(strength(out, 1000, 16000)).toBeLessThan(0.12);
  });
});
