import { describe, expect, test } from 'vitest';
import { Walker } from '../src/app/walker';
import { trunksOf } from '../src/world/forest';
import { sightOf, VIEWPOINTS, wayTo, type Viewpoint } from '../src/world/places';
import { isStandable, POND, SPAWN, type Spot } from '../src/world/shell';
import { PLACES } from '../src/world/state';

const trunks = trunksOf();
const views = PLACES.map((place) => [place, VIEWPOINTS[place]] as const);
const starts: readonly (readonly [string, Spot])[] = [['where visitors arrive', SPAWN], ...views.map(([place, { stand }]) => [`the ${place}`, stand] as const)];
const apart = (a: Spot, b: Spot): number => Math.hypot(a.x - b.x, a.z - b.z);

/** Whether every step along a straight line is on dry enough ground. */
function isDry(from: Spot, to: Spot): boolean {
  const steps = Math.ceil(apart(from, to) / 0.25);
  return Array.from({ length: steps + 1 }, (_, i) => i / Math.max(steps, 1)).every((t) => isStandable(from.x + (to.x - from.x) * t, from.z + (to.z - from.z) * t));
}

describe('places worth seeing', () => {
  test.each(views)('there is room to stand at the %s', (_place, { stand }) => {
    expect(isStandable(stand.x, stand.z)).toBe(true);
    expect(trunks.every((t) => apart(t, stand) > t.radius + 0.6)).toBe(true);
  });

  test('a narrow picture has no room for the pond and Mossback side by side, so it looks at Mossback', () => {
    expect(sightOf('pond', false)).not.toBeNull();
    expect(sightOf('pond', true)).toBeNull();
    expect(sightOf('tree', true)).toEqual(sightOf('tree', false));
  });

  test('goes straight there when nothing is in the way', () => {
    expect(wayTo(SPAWN, { x: -6, z: -20 })).toEqual([{ x: -6, z: -20 }]);
  });

  test('keeps to dry ground on the way round the pond, by the shorter side', () => {
    const far = { x: POND.x + POND.rx * 1.3, z: POND.z + 1 };
    const near = { x: POND.x - POND.rx * 1.3, z: POND.z + 1 };
    const way = wayTo(near, far);
    expect(way.at(-1)).toEqual(far);
    expect([near, ...way].slice(0, -1).every((from, i) => isDry(from, way[i]))).toBe(true);
    expect(way.slice(0, -1).every((spot) => spot.z > POND.z)).toBe(true);
  });

  const walks = [24, 30, 60, 120].flatMap((rate) => starts.flatMap(([from, start]) => views.filter(([, view]) => view.stand !== start).map(([place, view]) => [from, place, rate, start, view] as const)));
  test.each(walks)('can be walked to from %s: the %s, at %i frames a second', (_from, _place, rate: number, start: Spot, view: Viewpoint) => {
    const walker = new Walker(trunks);
    walker.place(start.x, start.z);
    const look = view.look ?? walker.eye.clone().setZ(-48);
    walker.visit(wayTo(walker.eye, view.stand), () => look);
    let seconds = 0;
    while (apart(walker.eye, view.stand) > 0.6 && seconds < 30) {
      walker.update(1 / rate);
      seconds += 1 / rate;
    }
    expect(seconds).toBeLessThan(22);
    for (let i = 0; i < 4 * rate; i++) walker.update(1 / rate);
    expect(walker.ahead().angleTo(look.clone().sub(walker.eye))).toBeLessThan(0.15);
  });
});

test('whoever looks around on the way is left to look where they like', () => {
  const walker = new Walker([]);
  walker.visit([{ x: -8, z: -20 }], () => walker.eye.clone().setX(60));
  walker.update(1 / 60);
  walker.look(0.4, 0);
  const { yaw } = walker;
  for (let i = 0; i < 600; i++) walker.update(1 / 60);
  expect(apart(walker.eye, { x: -8, z: -20 })).toBeLessThan(0.5);
  expect(walker.yaw).toBeCloseTo(yaw);
});
