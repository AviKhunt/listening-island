import { Vector3 } from 'three';
import { describe, expect, test } from 'vitest';
import { Pace } from '../src/app/pace';
import { targetAlong } from '../src/app/pointing';
import { Walker } from '../src/app/walker';
import { heightAt, POND, SPAWN, WATER_LEVEL } from '../src/world/shell';
import { slabAt, wrap } from '../src/xr/lettering';
import { standAt, Tether, toWorld, turnAbout } from '../src/xr/stance';
import { Flick, steady } from '../src/xr/sticks';

describe('where the room is set down', () => {
  const head = { x: 0.6, z: -0.9 };

  test('someone anywhere in their room ends up exactly where they asked to be', () => {
    const stance = standAt({ x: 4, z: -12 }, head, 0.7);
    const at = toWorld(stance, head);
    expect(at.x).toBeCloseTo(4);
    expect(at.z).toBeCloseTo(-12);
  });

  test('turning swings the world round the head, not the head round the room', () => {
    const before = standAt({ x: 4, z: -12 }, head, 0);
    const after = turnAbout(before, head, Math.PI / 6);
    expect(toWorld(after, head).x).toBeCloseTo(4);
    expect(toWorld(after, head).z).toBeCloseTo(-12);
    expect(after.turn).toBeCloseTo(Math.PI / 6);
  });

  test('a positive turn is to the left', () => {
    const ahead = toWorld({ x: 0, z: 0, turn: Math.PI / 2 }, { x: 0, z: -1 });
    expect(ahead.x).toBeCloseTo(-1);
    expect(ahead.z).toBeCloseTo(0);
  });
});

describe('a board that follows a visitor', () => {
  const settle = (tether: Tether, heading: number): number => {
    for (let i = 0; i < 180; i++) tether.follow(heading, 1 / 90);
    return tether.follow(heading, 1 / 90);
  };

  test('stays where it can be read while they glance about', () => {
    const tether = new Tether();
    expect(tether.follow(0.2, 1 / 90)).toBe(0.2);
    expect(settle(tether, 0.7)).toBe(0.2);
  });

  test('comes round once they have turned away from it, by the shorter way', () => {
    const tether = new Tether();
    tether.follow(3, 1 / 90);
    const next = tether.follow(-2.2, 1 / 90);
    expect(next).toBeGreaterThan(3);
    expect(Math.cos(settle(tether, -2.2) + 2.2)).toBeGreaterThan(0.99);
  });

  test('is straight ahead at once when they are set down somewhere else', () => {
    const tether = new Tether();
    tether.follow(0, 1 / 90);
    tether.release();
    expect(tether.follow(0.6, 1 / 90)).toBe(0.6);
  });
});

describe('thumbsticks', () => {
  test('a stick at rest does not drift', () => {
    expect(steady(0.1)).toBe(0);
    expect(steady(-0.17)).toBe(0);
  });

  test('past the wobble it runs smoothly to full speed, both ways', () => {
    expect(steady(1)).toBeCloseTo(1);
    expect(steady(-1)).toBeCloseTo(-1);
    expect(steady(0.2)).toBeLessThan(0.05);
  });

  test('one push is one turn, however long it is held', () => {
    const flick = new Flick();
    const turns = [0, 0.5, 0.9, 1, 1, 0.6, 0.2, 0, -0.9, -1].map((v) => flick.feed(v));
    expect(turns).toEqual([0, 0, 1, 0, 0, 0, 0, 0, -1, 0]);
  });
});

describe('lettering in the world', () => {
  const measure = (text: string): number => text.length * 10;

  test('breaks lines between words, and loses none of them', () => {
    const lines = wrap('I have carried this meadow for eleven thousand years.', 200, measure);
    expect(lines.every((l) => measure(l) <= 200)).toBe(true);
    expect(lines.join(' ')).toBe('I have carried this meadow for eleven thousand years.');
  });

  test('a word longer than the line gets a line of its own', () => {
    expect(wrap('oh Llanfairpwllgwyngyll yes', 100, measure)).toEqual(['oh', 'Llanfairpwllgwyngyll', 'yes']);
  });

  test('nothing to say needs no lines', () => expect(wrap('  ', 100, measure)).toEqual([]));

  test('finds the suggestion that is pointed at', () => {
    const slabs = [{ text: 'a', x: 10, y: 10, width: 50, height: 20 }, { text: 'b', x: 70, y: 10, width: 50, height: 20 }];
    expect(slabAt(slabs, 80, 20)?.text).toBe('b');
    expect(slabAt(slabs, 65, 20)).toBeNull();
  });
});

describe('what a line of sight meets', () => {
  // High enough to see over the rise between the clearing and the pond.
  const eye = new Vector3(SPAWN.x, 12, SPAWN.z);
  const head = new Vector3(0, 11, -50);
  const towards = (at: Vector3): Vector3 => at.clone().sub(eye).normalize();

  test('the head, before anything behind it', () => {
    expect(targetAlong(eye, towards(head), { head, memoryAlong: () => null })).toMatchObject({ kind: 'head' });
  });

  test('a flower, before the ground it grows in', () => {
    const memory = { id: 'm1', kind: 'home', text: 'you grew up by the sea', at: 0 } as const;
    const down = new Vector3(0.1, -0.8, -0.3).normalize();
    expect(targetAlong(eye, down, { head, memoryAlong: () => ({ memory, distance: 3 }) })).toEqual({ kind: 'memory', memory, distance: 3 });
  });

  test('water and grass are told apart', () => {
    const pond = targetAlong(eye, towards(new Vector3(POND.x, WATER_LEVEL, POND.z)), { head: null, memoryAlong: () => null });
    const grass = targetAlong(eye, new Vector3(0, -1, -0.1).normalize(), { head: null, memoryAlong: () => null });
    expect(pond?.kind).toBe('water');
    expect(grass?.kind).toBe('ground');
    expect(grass?.distance).toBeCloseTo(12 - heightAt(SPAWN.x, SPAWN.z), 0);
  });

  test('the open sky is nothing', () => {
    expect(targetAlong(eye, new Vector3(0, 1, 0.2).normalize(), { head, memoryAlong: () => null })).toBeNull();
  });
});

describe('living in a headset', () => {
  test('a visitor can be set down somewhere without walking there', () => {
    const w = new Walker([]);
    let steps = 0;
    w.onStep = () => steps++;
    w.place(-6, -20);
    w.update(1 / 60);
    expect(w.eye.x).toBeCloseTo(-6, 1);
    expect(w.eye.z).toBeCloseTo(-20, 1);
    expect(steps).toBe(0);
  });

  test('sixty frames a second is slow for a screen that shows ninety', () => {
    const feedTwoSeconds = (pace: Pace): number => {
      for (let i = 0; i < 400; i++) pace.feed(1 / 60);
      return pace.scale;
    };
    expect(feedTwoSeconds(new Pace())).toBe(1);
    expect(feedTwoSeconds(new Pace(90))).toBeLessThan(0.9);
  });
});
