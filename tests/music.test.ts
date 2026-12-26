import { describe, expect, test } from 'vitest';
import { chant, SONG } from '../src/audio/chant';
import { HARMONIES, moodOf, nextPluck, noteHz, songHarmony } from '../src/audio/music';
import { seeded } from '../src/shared/math';
import { apply, initialWorld } from '../src/world/state';
import { MURMUR_RATE } from '../src/voice/murmur';

describe('the music', () => {
  test('follows the sky', () => {
    expect(moodOf(initialWorld)).toBe('dawn');
    expect(moodOf(apply(initialWorld, { kind: 'time', hour: 12 }))).toBe('day');
    expect(moodOf(apply(initialWorld, { kind: 'time', hour: 23 }))).toBe('night');
    expect(moodOf(apply(initialWorld, { kind: 'weather', weather: 'rain' }))).toBe('rain');
    expect(moodOf(apply(initialWorld, { kind: 'travel', realm: 'space' }))).toBe('space');
    expect(moodOf(apply(initialWorld, { kind: 'travel', realm: 'sea' }))).toBe('sea');
  });

  test('plucked notes always belong to the chord’s scale and move in small steps', () => {
    const random = seeded(3);
    for (const chords of Object.values(HARMONIES)) {
      for (const h of chords) {
        let note = nextPluck(h, null, random);
        for (let i = 0; i < 60; i++) {
          const next = nextPluck(h, note, random);
          expect(h.scale).toContain(next % 12);
          expect(Math.abs(next - note)).toBeLessThanOrEqual(12);
          expect(next).toBeGreaterThanOrEqual(60);
          expect(next).toBeLessThanOrEqual(90);
          note = next;
        }
      }
    }
  });

  test('every note of a chord is in its own scale', () => {
    Object.values(HARMONIES).flat().forEach((h) => h.pad.forEach((n) => expect(h.scale).toContain(n % 12)));
  });

  test('knows concert pitch', () => {
    expect(noteHz(69)).toBeCloseTo(440);
    expect(noteHz(57)).toBeCloseTo(220);
  });
});

describe('the song', () => {
  const seconds = SONG.reduce((n, s) => n + s.seconds, 0);

  test('is long, low and in key', () => {
    expect(seconds).toBeGreaterThan(18);
    expect(seconds).toBeLessThan(34);
    SONG.forEach((s) => expect(noteHz(s.note)).toBeLessThan(150));
  });

  test('is accompanied by a chord at every moment, and the sung notes fit it', () => {
    let at = 0;
    for (const s of SONG) {
      expect(songHarmony(at + s.seconds / 2).scale).toContain(s.note % 12);
      at += s.seconds;
    }
  });

  test('is audible, clean and ends in silence', () => {
    const pcm = chant(SONG);
    const peak = pcm.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    expect(pcm.length / MURMUR_RATE).toBeGreaterThan(seconds);
    expect(peak).toBeGreaterThan(0.4);
    expect(peak).toBeLessThanOrEqual(1);
    expect(Math.abs(pcm.at(-1) ?? 1)).toBeLessThan(0.01);
  });
});
