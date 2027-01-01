import { Vector3 } from 'three';
import { describe, expect, test, vi } from 'vitest';
import { Timeline } from '../src/app/timeline';
import { EYE_HEIGHT, Walker } from '../src/app/walker';
import { bedFor } from '../src/world/keepsakes';
import { heightAt, isStandable, meadowAt, SPAWN } from '../src/world/shell';

const run = (w: Walker, seconds: number) => { for (let t = 0; t < seconds; t += 1 / 60) w.update(1 / 60); };

describe('walking', () => {
  test('starts at the spawn, at eye height, facing the head', () => {
    const w = new Walker([]);
    run(w, 0.2);
    expect(w.eye.x).toBeCloseTo(SPAWN.x);
    expect(w.eye.y).toBeCloseTo(heightAt(SPAWN.x, SPAWN.z) + EYE_HEIGHT, 1);
    expect(w.ahead().z).toBeLessThan(-0.95);
  });

  test('goes the way it is looking', () => {
    const w = new Walker([]);
    w.look(Math.PI / 2, 0);
    w.steer({ forward: 1, side: 0, hurry: false });
    run(w, 1.5);
    expect(w.eye.x).toBeLessThan(SPAWN.x - 1.5);
    expect(Math.abs(w.eye.z - SPAWN.z)).toBeLessThan(0.4);
  });

  test('can never leave the shell, whichever way it runs', () => {
    for (let a = 0; a < 12; a++) {
      const w = new Walker([]);
      w.look((a / 12) * Math.PI * 2, 0);
      w.steer({ forward: 1, side: 0, hurry: true });
      run(w, 25);
      expect(isStandable(w.eye.x, w.eye.z)).toBe(true);
    }
  });

  test('walks round trees rather than through them', () => {
    const tree = { x: SPAWN.x + 0.05, z: SPAWN.z - 4, radius: 0.6 };
    const w = new Walker([]);
    // Planted after they arrived.
    w.trunks = [tree];
    w.steer({ forward: 1, side: 0, hurry: false });
    let nearest = Infinity;
    for (let i = 0; i < 400; i++) {
      w.update(1 / 60);
      nearest = Math.min(nearest, Math.hypot(w.eye.x - tree.x, w.eye.z - tree.z));
    }
    expect(nearest).toBeGreaterThan(tree.radius);
    expect(w.eye.z).toBeLessThan(tree.z - 1);
  });

  test.each([30, 60])('gets past a trunk however it meets it, at %i frames a second', (rate) => {
    const goal = { x: -6, z: -14 };
    const stuck = Array.from({ length: 41 }, (_, i) => (i - 20) / 20).filter((aside) => {
      const w = new Walker([{ x: (SPAWN.x + goal.x) / 2 + aside, z: (SPAWN.z + goal.z) / 2, radius: 0.6 }]);
      w.walkTo(goal.x, goal.z);
      for (let i = 0; i < 9 * rate; i++) w.update(1 / rate);
      return Math.hypot(w.eye.x - goal.x, w.eye.z - goal.z) > 0.5;
    });
    expect(stuck).toEqual([]);
  });

  test('walks to a place and stops there', () => {
    const w = new Walker([]);
    w.walkTo(-6, -20);
    run(w, 6);
    expect(Math.hypot(w.eye.x + 6, w.eye.z + 20)).toBeLessThan(0.5);
    expect(w.speed).toBeLessThan(0.05);
  });

  test('gives up on a place it cannot reach', () => {
    const w = new Walker([]);
    w.walkTo(200, 0);
    run(w, 40);
    expect(w.speed).toBeLessThan(0.05);
  });

  test('looking up and down has limits', () => {
    const w = new Walker([]);
    w.look(0, 20);
    expect(w.pitch).toBeLessThan(Math.PI / 2);
    w.look(0, -40);
    expect(w.pitch).toBeGreaterThan(-Math.PI / 2);
  });

  test('turns to face something, the short way round', () => {
    const w = new Walker([]);
    w.look(3, 0);
    w.face(new Vector3(0, 12, -60), 4);
    run(w, 4);
    expect(w.ahead().dot(new Vector3(0, 12, -60).sub(w.eye).normalize())).toBeGreaterThan(0.98);
  });
});

describe('the timeline', () => {
  test('runs steps from 0 to 1 and then goes on', async () => {
    const line = new Timeline();
    const seen: number[] = [];
    const done = vi.fn();
    void line.tween(1, (k) => seen.push(k)).then(done);
    for (let i = 0; i < 11; i++) line.update(0.1);
    await Promise.resolve();
    expect(seen.at(-1)).toBe(1);
    expect(seen.every((k, i) => i === 0 || k >= seen[i - 1])).toBe(true);
    expect(done).toHaveBeenCalled();
  });

  test('waits in the world’s time, not the clock’s', async () => {
    const line = new Timeline();
    let reached = false;
    void line.wait(2).then(() => { reached = true; });
    line.update(1.5);
    await Promise.resolve();
    expect(reached).toBe(false);
    line.update(0.6);
    await Promise.resolve();
    expect(reached).toBe(true);
  });
});

describe('where memories are planted', () => {
  test('always in open grass, apart from each other and clear of the trees', () => {
    const trunks = [{ x: -5, z: -22, radius: 0.5 }];
    const beds: { x: number; z: number }[] = [];
    for (let i = 0; i < 40; i++) beds.push(bedFor(`memory ${i}`, beds, trunks));
    beds.forEach((b, i) => {
      expect(meadowAt(b.x, b.z)).toBeGreaterThan(0.5);
      expect(Math.hypot(b.x + 5, b.z + 22)).toBeGreaterThan(1);
      beds.slice(0, i).forEach((o) => expect(Math.hypot(b.x - o.x, b.z - o.z)).toBeGreaterThan(0.8));
    });
  });

  test('the same memory grows in the same place every time', () => {
    expect(bedFor('abc', [], [])).toEqual(bedFor('abc', [], []));
  });
});

describe('glancing at something', () => {
  test('looks up at it, then back at what was there before', () => {
    const w = new Walker([]);
    run(w, 0.5);
    const before = w.ahead();
    w.glance(new Vector3(w.eye.x, w.eye.y + 60, w.eye.z - 80), 4);
    run(w, 3.5);
    expect(w.pitch).toBeGreaterThan(0.5);
    run(w, 5);
    expect(w.ahead().dot(before)).toBeGreaterThan(0.995);
  });

  test('remembers where it came from when there is more to see up there', () => {
    const w = new Walker([]);
    const before = w.ahead();
    const sky = new Vector3(w.eye.x, w.eye.y + 60, w.eye.z - 80);
    w.glance(sky, 4);
    run(w, 3.5);
    w.glance(sky, 4);
    run(w, 9);
    expect(w.ahead().dot(before)).toBeGreaterThan(0.995);
  });

  test('can last until somebody has finished, and only then goes back', () => {
    const w = new Walker([]);
    const before = w.ahead();
    w.glance(new Vector3(w.eye.x, w.eye.y + 60, w.eye.z - 80), Infinity);
    run(w, 60);
    expect(w.pitch).toBeGreaterThan(0.5);
    w.lookBack();
    run(w, 5);
    expect(w.ahead().dot(before)).toBeGreaterThan(0.995);
  });

  test('lets the visitor look elsewhere instead', () => {
    const w = new Walker([]);
    w.glance(new Vector3(w.eye.x, w.eye.y + 60, w.eye.z - 80), 4);
    run(w, 1);
    w.look(1, 0);
    const { yaw } = w;
    run(w, 6);
    expect(w.yaw).toBeCloseTo(yaw);
  });
});
