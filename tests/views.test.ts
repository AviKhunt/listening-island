import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, test, vi } from 'vitest';
import { Views } from '../src/app/views';
import { Walker } from '../src/app/walker';
import { halfWidthAt, heightAt, RIM } from '../src/world/shell';

const setting = (width = 1440, height = 900) => {
  const views = new Views();
  const walker = new Walker([]);
  const camera = new PerspectiveCamera();
  views.fit(camera, width, height);
  const run = (seconds: number, fly = false) => {
    for (let t = 0; t < seconds; t += 1 / 30) views.update(1 / 30, fly, walker, camera);
    camera.updateMatrixWorld();
  };
  return { views, walker, camera, run };
};

describe('where the camera is', () => {
  test('waits far out, with the island to one side of the title', () => {
    const { views, camera, run } = setting();
    run(3);
    expect(camera.position.length()).toBeGreaterThan(60);
    expect(views.flying).toBe(true);
    expect(camera.view?.offsetX).toBeLessThan(-100);
  });

  test('holds still for people who get dizzy, unless they move it themselves', () => {
    const { views, camera, run } = setting();
    views.still = true;
    run(2);
    const waiting = camera.position.clone();
    run(20);
    expect(camera.position.distanceTo(waiting)).toBeLessThan(0.01);
    void views.descend();
    run(1);
    run(5, true);
    const floating = camera.position.clone();
    run(20, true);
    expect(camera.position.distanceTo(floating)).toBeLessThan(0.01);
    views.look(0.5, 0);
    run(1, true);
    expect(camera.position.distanceTo(floating)).toBeGreaterThan(10);
  });

  test('on a tall screen the island sits above the title instead', () => {
    const { camera, run } = setting(390, 844);
    run(3);
    expect(camera.view?.offsetX).toBeGreaterThan(0);
    expect(camera.view?.offsetY).toBeGreaterThan(50);
  });

  test.each([[390, 844], [360, 640], [768, 1024], [1024, 768], [1440, 860], [1920, 1080]])('fits the whole island behind the title at %i by %i', (width, height) => {
    const { camera, run } = setting(width, height);
    run(3);
    const across = Array.from({ length: 60 }, (_, i) => {
      const z = Math.cos((i / 60) * Math.PI * 2) * RIM.z * 0.99;
      const x = halfWidthAt(z) * (i < 30 ? 1 : -1);
      return new Vector3(x, heightAt(x, z), z).project(camera).x;
    });
    expect(Math.max(...across)).toBeLessThan(0.98);
    expect(Math.min(...across)).toBeGreaterThan(-0.98);
  });

  test.each([[390, 844], [768, 1024], [1440, 860]])('shows all of Mossback, face included, to whoever asks how big it is, at %i by %i', (width, height) => {
    const { views, camera, run } = setting(width, height);
    // Where its head rests when it looks up at someone floating outside.
    const face = [-7, 7].flatMap((x) => [-8, 8].map((y) => new Vector3(3.7 + x, y, -70.5)));
    void views.descend();
    run(9);
    for (const seconds of [8, 6, 6]) {
      run(seconds, true);
      const across = face.map((p) => p.clone().project(camera).x);
      expect(Math.max(...across)).toBeLessThan(1);
      expect(Math.min(...across)).toBeGreaterThan(-1);
    }
  });

  test('comes down to stand on the island, and says when it has', async () => {
    const { views, walker, camera, run } = setting();
    const landed = vi.fn();
    void views.descend().then(landed);
    run(3);
    await Promise.resolve();
    expect(landed).not.toHaveBeenCalled();
    run(6);
    await Promise.resolve();
    expect(landed).toHaveBeenCalled();
    expect(camera.position.distanceTo(walker.eye)).toBeLessThan(0.01);
    expect(camera.view?.enabled ?? false).toBe(false);
  });

  test('never dips into the ground on the way', () => {
    const { views, walker, camera, run } = setting();
    void views.descend();
    for (let i = 0; i < 80; i++) {
      run(0.1);
      expect(camera.position.y).toBeGreaterThan(walker.eye.y - 0.1);
    }
  });

  test('later flights look back from the front, with nothing to make room for', () => {
    const { views, camera, run } = setting();
    void views.descend();
    run(9);
    run(12, true);
    expect(camera.position.z).toBeLessThan(-60);
    expect(camera.view?.enabled ?? false).toBe(false);
  });

  test('shows its better side first, however long the visit has lasted', () => {
    const { views, camera, run } = setting();
    void views.descend();
    run(100);
    run(8, true);
    const first = camera.position.clone();
    run(9);
    run(40);
    run(8, true);
    expect(camera.position.distanceTo(first)).toBeLessThan(1);
    expect(first.z).toBeLessThan(-60);
  });

  test('someone who gets dizzy is moved at once, and nothing shakes', async () => {
    const { views, walker, camera, run } = setting();
    views.still = true;
    views.shake = 1;
    void views.descend();
    run(0.1);
    expect(camera.position.distanceTo(walker.eye)).toBeLessThan(0.001);
  });
});

describe('beside the text of a website', () => {
  const arrived = () => {
    const place = setting();
    void place.views.descend();
    place.run(9);
    return place;
  };

  test('the picture glides to where there is room for it, and back', () => {
    const { views, camera, run } = arrived();
    expect(camera.view?.enabled ?? false).toBe(false);
    views.lean = { aside: 0.2, above: 0 };
    run(0.2);
    const onTheWay = camera.view?.offsetX ?? 0;
    expect(onTheWay).toBeLessThan(0);
    run(4);
    expect(camera.view?.offsetX).toBeCloseTo(-0.2 * 1440, -1);
    expect(onTheWay).toBeGreaterThan(camera.view?.offsetX ?? 0);
    views.lean = null;
    run(5);
    expect(camera.view?.enabled).toBe(false);
  });

  test('takes the place of the room that the title needs', () => {
    const { views, camera, run } = setting(390, 844);
    views.lean = { aside: 0, above: 0.25 };
    run(5);
    expect(camera.view?.offsetY).toBeCloseTo(0.25 * 844, -1);
    expect(camera.view?.offsetX).toBeCloseTo(0, 0);
  });

  test('is there at once for people who get dizzy', () => {
    const { views, camera, run } = arrived();
    views.still = true;
    views.lean = { aside: -0.2, above: 0 };
    run(1 / 30);
    expect(camera.view?.offsetX).toBeCloseTo(0.2 * 1440, 0);
  });
});
