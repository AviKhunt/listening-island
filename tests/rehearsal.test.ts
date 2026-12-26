import { DirectionalLight, Group, Mesh, Points, Scene, type Object3D } from 'three';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { drawnIn, onShow, Rehearsal, showing } from '../src/render/rehearsal';

/** A rock, a lamp, dust in the air, and a whale that stays away until it is called, with a barnacle on it. */
function scenery() {
  const [scene, rock, lamp, dust, whale, barnacle] = [new Scene(), new Mesh(), new DirectionalLight(), new Points(), new Group(), new Mesh()];
  whale.visible = false;
  barnacle.frustumCulled = false;
  whale.add(barnacle);
  scene.add(rock, lamp, dust, whale);
  return { scene, rock, lamp, dust, whale, barnacle };
}

/** What a camera would be shown, going by three's own rules. */
function seenIn(scene: Scene): Object3D[] {
  const seen: Object3D[] = [];
  const look = (o: Object3D): void => {
    if (!o.visible) return;
    if (o.layers.mask !== 0 && !o.frustumCulled) seen.push(o);
    o.children.forEach(look);
  };
  look(scene);
  return seen;
}

describe('getting the graphics card ready', () => {
  test('finds everything that can be drawn, hidden or not', () => {
    const { scene, rock, dust, barnacle } = scenery();
    expect(drawnIn(scene)).toEqual([rock, dust, barnacle]);
  });

  test('knows what is on show, and that a hidden whale hides its barnacles', () => {
    const { rock, barnacle } = scenery();
    expect([rock, barnacle].map(onShow)).toEqual([true, false]);
  });

  test('draws one thing by itself, hidden or out of sight, and leaves the light on', () => {
    const { scene, rock, lamp, dust, barnacle } = scenery();
    let seen: Object3D[] = [];
    showing([barnacle], scene, () => (seen = seenIn(scene)));
    expect(seen).toContain(barnacle);
    expect(seen).toContain(lamp);
    expect(seen).not.toContain(rock);
    expect(seen).not.toContain(dust);
  });

  test('draws everything there is', () => {
    const { scene, rock, dust, barnacle } = scenery();
    let seen: Object3D[] = [];
    showing(drawnIn(scene), scene, () => (seen = seenIn(scene)));
    expect(seen).toEqual(expect.arrayContaining([rock, dust, barnacle]));
  });

  test('puts everything back, even when drawing fails', () => {
    const { scene, rock, whale, barnacle } = scenery();
    const state = (): unknown => [rock, whale, barnacle].map((o) => [o.visible, o.frustumCulled, o.layers.mask]);
    const before = state();
    showing([barnacle], scene, () => undefined);
    expect(state()).toEqual(before);
    expect(() => showing([rock], scene, () => { throw new Error('The card is gone.'); })).toThrow('The card is gone.');
    expect(state()).toEqual(before);
  });
});

describe('rehearsing', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  const PAUSE = 100;

  /** A card that notes down what it is asked to draw, and can be kept busy with something else. */
  function card() {
    const drawn: (readonly Object3D[])[] = [];
    const state = { busy: false };
    return { drawn, state, rehearsal: new Rehearsal((things) => void drawn.push(things), () => state.busy) };
  }

  const things = (): readonly [Mesh, Mesh, Mesh] => [new Mesh(), new Mesh(), new Mesh()];

  test('draws each thing once and never again', () => {
    const { rehearsal, drawn } = card();
    const [rock, tree, whale] = things();
    rehearsal.now([rock, tree]);
    rehearsal.now([tree, whale]);
    rehearsal.now([rock, whale]);
    expect(drawn).toEqual([[rock, tree], [whale]]);
  });

  test('takes them one at a time, with a pause before each', async () => {
    const { rehearsal, drawn } = card();
    const [rock, tree, whale] = things();
    rehearsal.now([tree]);
    const done = rehearsal.slowly([rock, tree, whale], PAUSE);
    expect(drawn).toEqual([[tree]]);
    await vi.advanceTimersByTimeAsync(PAUSE);
    expect(drawn).toEqual([[tree], [rock]]);
    await vi.advanceTimersByTimeAsync(PAUSE);
    expect(drawn).toEqual([[tree], [rock], [whale]]);
    await done;
  });

  test('gives way when the card is needed for something else, and goes on from there later', async () => {
    const { rehearsal, drawn, state } = card();
    const [rock, tree, whale] = things();
    const first = rehearsal.slowly([rock, tree, whale], PAUSE);
    await vi.advanceTimersByTimeAsync(PAUSE);
    state.busy = true;
    await vi.advanceTimersByTimeAsync(PAUSE);
    await first;
    expect(drawn).toEqual([[rock]]);
    state.busy = false;
    const second = rehearsal.slowly([rock, tree, whale], PAUSE);
    await vi.advanceTimersByTimeAsync(PAUSE * 2);
    await second;
    expect(drawn).toEqual([[rock], [tree], [whale]]);
  });

  test('draws nothing twice when two of them are at work', async () => {
    const { rehearsal, drawn } = card();
    const all = things();
    const both = Promise.all([rehearsal.slowly(all, PAUSE), rehearsal.slowly(all, PAUSE)]);
    await vi.runAllTimersAsync();
    await both;
    expect(drawn.flat()).toHaveLength(all.length);
  });

  test('starts again once the card has forgotten everything', () => {
    const { rehearsal, drawn } = card();
    const [rock] = things();
    rehearsal.now([rock]);
    rehearsal.forget();
    rehearsal.now([rock]);
    expect(drawn).toEqual([[rock], [rock]]);
  });

  test('does not count what could not be drawn', () => {
    const drawn: (readonly Object3D[])[] = [];
    const draw = vi.fn((some: readonly Object3D[]) => void drawn.push(some)).mockImplementationOnce(() => {
      throw new Error('The card is gone.');
    });
    const rehearsal = new Rehearsal(draw, () => false);
    const [rock] = things();
    expect(() => rehearsal.now([rock])).toThrow('The card is gone.');
    rehearsal.now([rock]);
    expect(drawn).toEqual([[rock]]);
  });
});
