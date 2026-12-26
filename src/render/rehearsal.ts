import { Mesh, Points, type Camera, type Object3D, type Scene, type WebGLRenderer, type WebGLRenderTarget } from 'three';

/*
 * A graphics card gets ready for a thing only when it first has to draw it, and
 * that can take long enough to be seen. So everything is drawn once before its
 * time, in a picture nobody looks at.
 */

/** Has the shaders for drawing `things` into a target built while the page carries on. The light may come from another scene. */
export function buildShaders(renderer: WebGLRenderer, target: WebGLRenderTarget | null, things: Object3D, camera: Camera, scene: Scene | null = null): Promise<unknown> {
  renderer.setRenderTarget(target);
  try {
    return renderer.compileAsync(things, camera, scene);
  } finally {
    // Only the start of it looks at the target.
    renderer.setRenderTarget(null);
  }
}

const canBeDrawn = (o: Object3D): boolean => o instanceof Mesh || o instanceof Points;

/** Everything in there that can be drawn, hidden or not. */
export function drawnIn(place: Object3D): Object3D[] {
  const found: Object3D[] = [];
  place.traverse((o) => void (canBeDrawn(o) && found.push(o)));
  return found;
}

/** Whether it is meant to be seen, which takes everything it hangs on as well. */
export const onShow = (o: Object3D): boolean => o.visible && (o.parent === null || onShow(o.parent));

/** Calls `draw` with nothing but `things` in the scene, even if they are hidden or out of sight. The lights stay on. */
export function showing(things: readonly Object3D[], scene: Scene, draw: () => void): void {
  const wanted = new Set(things);
  const before: (() => void)[] = [];
  scene.traverse((o) => {
    const { visible, frustumCulled } = o;
    const { mask } = o.layers;
    before.push(() => {
      Object.assign(o, { visible, frustumCulled });
      o.layers.mask = mask;
    });
    Object.assign(o, { visible: true, frustumCulled: false });
    if (canBeDrawn(o) && !wanted.has(o)) o.layers.disableAll();
  });
  try {
    draw();
  } finally {
    before.forEach((putBack) => putBack());
  }
}

/** Remembers what the card has drawn before, so that nothing is drawn ahead of its time twice. */
export class Rehearsal {
  private known = new WeakSet<Object3D>();

  /** `busy` says that the card is needed for something else. */
  constructor(private readonly draw: (things: readonly Object3D[]) => void, private readonly busy: () => boolean) {}

  /** Draws whatever is new among these, all of it in one go. */
  now(things: readonly Object3D[]): void {
    const fresh = things.filter((o) => !this.known.has(o));
    if (fresh.length === 0) return;
    this.draw(fresh);
    fresh.forEach((o) => this.known.add(o));
  }

  /** One thing at a time, because each of them can hold up a picture. Gives up when the card is busy, and can be asked again. */
  async slowly(things: readonly Object3D[], pause: number): Promise<void> {
    for (const thing of things) {
      if (this.known.has(thing)) continue;
      await new Promise((resolve) => setTimeout(resolve, pause));
      if (this.busy()) return;
      this.now([thing]);
    }
  }

  /** For a card that has lost everything. */
  forget(): void {
    this.known = new WeakSet();
  }
}
