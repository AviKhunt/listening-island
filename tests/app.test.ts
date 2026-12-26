import { Vector3 } from 'three';
import { describe, expect, test } from 'vitest';
import { hintsFor } from '../src/app/hints';
import { Pace, stepsOf } from '../src/app/pace';
import { groundUnder, meets } from '../src/app/pointing';
import { defaultSettings, loadSettings, saveSettings } from '../src/app/settings';
import { apply, initialWorld } from '../src/world/state';
import { heightAt } from '../src/world/shell';

const shelf = (start: Record<string, string> = {}) => {
  const kept = { ...start };
  return { getItem: (k: string) => kept[k] ?? null, setItem: (k: string, v: string) => { kept[k] = v; }, removeItem: (k: string) => { delete kept[k]; } };
};

describe('pointing at things', () => {
  test('finds the ground under a point on the screen', () => {
    const eye = new Vector3(-2.5, heightAt(-2.5, -24) + 1.65, -24);
    const target = new Vector3(-6, heightAt(-6, -17), -17);
    const hit = groundUnder(eye, target.clone().sub(eye).normalize());
    expect(hit).not.toBeNull();
    expect(Math.hypot((hit?.x ?? 99) + 6, (hit?.z ?? 99) + 17)).toBeLessThan(0.5);
  });
  test('the sky is not the ground', () => expect(groundUnder(new Vector3(0, 12, -24), new Vector3(0, 0.6, -0.8))).toBeNull());
  test('knows when a line of sight meets something round', () => {
    expect(meets(new Vector3(), new Vector3(0, 0, -1), new Vector3(0, 1, -20), 3)).toBe(true);
    expect(meets(new Vector3(), new Vector3(0, 0, -1), new Vector3(0, 9, -20), 3)).toBe(false);
    expect(meets(new Vector3(), new Vector3(0, 0, -1), new Vector3(0, 0, 20), 3)).toBe(false);
  });
});

describe('keeping pace', () => {
  const run = (pace: Pace, dt: number, seconds: number) => { for (let t = 0; t < seconds; t += dt) pace.feed(dt); };
  test('gives up sharpness when the picture is slow, but never too much', () => {
    const pace = new Pace();
    run(pace, 1 / 28, 60);
    expect(pace.scale).toBeLessThan(0.8);
    expect(pace.scale).toBeGreaterThanOrEqual(0.55);
  });
  test('leaves a smooth picture alone', () => {
    const pace = new Pace();
    run(pace, 1 / 60, 20);
    expect(pace.scale).toBe(1);
  });
  test('a sleeping tab is not a slow one', () => {
    const pace = new Pace();
    run(pace, 1 / 60, 3);
    for (let i = 0; i < 50; i++) {
      pace.feed(5);
      run(pace, 1 / 60, 3);
    }
    expect(pace.scale).toBe(1);
  });
  test('the slowest computers are helped too, and within a few seconds', () => {
    const pace = new Pace();
    run(pace, 0.8, 16);
    expect(pace.scale).toBeLessThan(0.7);
  });

  test('after the graphics card has run out of room, it asks for less, and never for as much again', () => {
    const pace = new Pace();
    pace.easeOff();
    expect(pace.scale).toBeLessThan(0.8);
    const smaller = pace.scale;
    run(pace, 1 / 60, 60);
    expect(pace.scale).toBeLessThanOrEqual(smaller);
    for (let i = 0; i < 9; i++) pace.easeOff();
    expect(pace.scale).toBeGreaterThanOrEqual(0.55);
  });
});

describe('keeping the world on time', () => {
  const total = (steps: readonly number[]) => steps.reduce((sum, step) => sum + step, 0);

  test('a smooth picture is one step', () => expect(stepsOf(1 / 60)).toEqual([1 / 60]));

  test('a slow picture is several small steps, so the world keeps real time', () => {
    const steps = stepsOf(0.7);
    expect(total(steps)).toBeCloseTo(0.7);
    expect(Math.max(...steps)).toBeLessThanOrEqual(0.05);
  });

  test('a tab that was asleep does not rush to catch up', () => expect(total(stepsOf(600))).toBeCloseTo(2));

  test('no time, or time running backwards, is still one step', () => {
    expect(stepsOf(0)).toEqual([0]);
    expect(stepsOf(-3)).toEqual([0]);
  });
});

describe('hints', () => {
  test('offers a way home from anywhere else, and three things at a time', () => {
    expect(hintsFor(initialWorld, new Set(), () => 0.3)).toHaveLength(3);
    expect(hintsFor(apply(initialWorld, { kind: 'travel', realm: 'space' }), new Set(), () => 0.3)[0]).toMatch(/home/i);
    expect(hintsFor(apply(initialWorld, { kind: 'view', view: 'fly' }), new Set(), () => 0.3)[0]).toMatch(/down/i);
  });
  test('does not repeat what has been tried while something is left', () => {
    const first = hintsFor(initialWorld, new Set(), () => 0);
    const next = hintsFor(initialWorld, new Set(first), () => 0);
    expect(next.some((h) => first.includes(h))).toBe(false);
  });
});

describe('settings', () => {
  test('survive a reload, and ignore nonsense', () => {
    const s = shelf();
    const defaults = defaultSettings(false);
    saveSettings(s, { ...defaults, music: 0.35, captions: false });
    expect(loadSettings(s, defaults)).toEqual({ ...defaults, music: 0.35, captions: false });
    expect(loadSettings(s, defaults)).toMatchObject({ buttons: false, letters: true });
  });
  test.each(['{"music":"loud"}', '{"music":7}', '{"voice":-1}', '{"world":true}', '{"captions":1}', '{"sound":null}', 'null', '[]'])('ignore %s', (nonsense) => {
    const defaults = defaultSettings(false);
    expect(loadSettings(shelf({ 'mossback.settings': nonsense }), defaults)).toEqual(defaults);
  });
  test('start again when they are damaged', () => {
    const defaults = defaultSettings(true);
    expect(loadSettings(shelf({ 'mossback.settings': '{{{' }), defaults)).toEqual(defaults);
  });
});
