import { Group, PerspectiveCamera, Quaternion, Vector3, type Scene, type WebGLRenderer } from 'three';
import { Pace } from '../app/pace';
import type { Target } from '../app/pointing';
import type { Timeline } from '../app/timeline';
import { portrait } from '../app/views';
import type { Walker } from '../app/walker';
import type { Env } from '../render/env';
import { Veil } from '../render/veil';
import { damp } from '../shared/math';
import { heightAt, isStandable, type Spot } from '../world/shell';
import { Board, PUT_AWAY } from './board';
import { Hands } from './hands';
import { Lids } from './lids';
import { standAt, toWorld, turnAbout, type Stance } from './stance';
import { Flick } from './sticks';

export interface HeadsetEvents {
  /** What lies along a line of sight. */
  seek(eye: Vector3, direction: Vector3): Target | null;
  /** Something in the world was pointed at and picked. */
  choose(target: Target): void;
  /** The memory being pointed at has changed. */
  over(id: string | null): void;
  /** A suggestion was picked, as if the visitor had said it. */
  say(text: string): void;
  /** They have seen the numbers for help and want them gone. */
  putAway(): void;
  left(): void;
}

/** What the rest of the app knows and the headset has to follow. */
export interface Journey {
  readonly walker: Walker;
  /** Whether they asked to see the whole turtle from outside. */
  readonly outside: boolean;
  /** How hard the ground shakes, in metres. */
  readonly shaking: number;
}

const TURN = Math.PI / 6;
const USUAL_RATE = 72;
const EYES_ABOVE_FLOOR = 1.6;
const TREMBLE_SECONDS = 0.1;

const headingOf = (turn: Quaternion): number => {
  const ahead = new Vector3(0, 0, -1).applyQuaternion(turn);
  return Math.atan2(-ahead.x, -ahead.z);
};

/** A visit through a headset: the visitor's own room, set down on the shell. */
export class Headset {
  readonly camera = new PerspectiveCamera(58, 1, 0.1, 6000);
  /** Where the visitor's eyes are in the world. */
  readonly eye = new Vector3();
  present = false;

  private readonly rig = new Group();
  private readonly veil: Veil;
  private readonly lids: Lids;
  private readonly hands: Hands;
  private board: Board | null = null;
  private hints: readonly string[] = [];
  private pace = new Pace(USUAL_RATE);
  private stance: Stance = { x: 0, z: 0, turn: 0 };
  private floor = 0;
  private placed = false;
  private outside = false;
  private readonly flick = new Flick();
  private readonly aims: (Target | string | null)[] = [null, null];
  private next = 0;
  private sinceTremble = 0;

  constructor(private readonly renderer: WebGLRenderer, private readonly scene: Scene, env: Env, timeline: Timeline, private readonly events: HeadsetEvents) {
    this.veil = new Veil(env);
    this.lids = new Lids(timeline);
    this.hands = new Hands(renderer.xr, (i) => this.pick(i));
    // Comes once the renderer has gone back to the screen, which the end of the session itself does not wait for.
    renderer.xr.addEventListener('sessionend', () => this.leave());
    this.camera.add(this.veil.mesh);
    this.rig.add(this.camera, this.hands.group);
  }

  /** Whether this browser can show the island in a headset. */
  static async supported(): Promise<boolean> {
    try {
      return (await navigator.xr?.isSessionSupported('immersive-vr')) ?? false;
    } catch {
      return false;
    }
  }

  /** How much of the grass and cloud to draw to keep up with the screens, 0..1. */
  get detail(): number {
    return this.pace.scale;
  }

  /** Whether the visitor is there, and sees nothing of what is drawn. */
  get blind(): boolean {
    return this.placed && this.lids.shut;
  }

  /** Has the visitor blink, for whatever should happen unseen. */
  async rest(): Promise<void> {
    if (this.present) await this.lids.blink(() => undefined);
  }

  /** Call from a press. Rejects when the browser or the visitor says no. */
  async enter(sharpness: number): Promise<void> {
    if (this.present || !navigator.xr) return;
    const session = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'], optionalFeatures: ['hand-tracking', 'layers'] });
    try {
      await this.wear(session, sharpness);
    } catch (error) {
      // Left open, it would keep the headset dark until it is switched off.
      await session.end().catch(() => undefined);
      throw error;
    }
  }

  private async wear(session: XRSession, sharpness: number): Promise<void> {
    const { xr } = this.renderer;
    xr.enabled = true;
    xr.setReferenceSpaceType('local-floor');
    xr.setFramebufferScaleFactor(sharpness);
    xr.setFoveation(1);
    this.board ??= new Board();
    this.board.suggest(this.hints);
    await xr.setSession(session);
    this.pace = new Pace(session.frameRate ?? USUAL_RATE);
    this.scene.add(this.rig, this.hands.ring, this.board.mesh);
    this.lids.close();
    this.darken();
    this.placed = this.outside = false;
    this.present = true;
  }

  // What the board says

  say(sentence: string): void {
    this.board?.say(sentence);
  }

  hear(text: string): void {
    this.board?.hear(text);
  }

  suggest(hints: readonly string[]): void {
    this.hints = hints;
    this.board?.suggest(hints);
  }

  tell(status: string): void {
    this.board?.tell(status);
  }

  settle(): void {
    this.board?.settle();
  }

  clear(): void {
    this.board?.clear();
  }

  /** Keeps the numbers for help in sight. */
  pin(helping: boolean): void {
    this.board?.pin(helping);
  }

  /** Sets the visitor down somewhere else, facing what there is to see. */
  visit(stand: Spot, look: Vector3): void {
    void this.lids.blink(() => {
      this.outside = false;
      this.face(stand, Math.atan2(stand.x - look.x, stand.z - look.z));
      this.floor = heightAt(stand.x, stand.z);
    });
  }

  // Every frame

  /** Trims the scene when the lenses are not being fed fast enough. */
  keepPace(seconds: number): void {
    if (this.placed) this.pace.feed(seconds);
  }

  update(dt: number, journey: Journey): void {
    const { camera, rig } = this;
    const { xr } = this.renderer;
    this.darken();
    xr.updateCamera(camera);
    this.eye.copy(journey.walker.eye);
    if (!this.placed && !this.arrive(journey.walker)) return;
    this.travel(journey);
    if (!this.outside) this.walk(dt, journey.walker);
    rig.position.set(this.stance.x, this.floor, this.stance.z);
    rig.rotation.y = this.stance.turn;
    rig.updateMatrixWorld(true);
    xr.updateCamera(camera);
    this.eye.setFromMatrixPosition(camera.matrixWorld);

    const heading = headingOf(camera.quaternion) + this.stance.turn;
    this.board?.update(dt, this.eye, heading);
    this.point();
    this.tremble(dt, journey.shaking);
  }

  private darken(): void {
    this.veil.dark.value = this.lids.dark;
    this.veil.update();
  }

  private get head(): Spot {
    return this.camera.position;
  }

  /** Waits for the first look through the lenses, then sets the room down facing Mossback. */
  private arrive({ eye }: Walker): boolean {
    const { xr } = this.renderer;
    const space = xr.getReferenceSpace();
    if (!space || !xr.getFrame()?.getViewerPose(space)) return false;
    this.placed = true;
    this.face(eye, 0);
    this.floor = heightAt(eye.x, eye.z);
    void this.lids.open();
    return true;
  }

  /** Puts the visitor's head over a spot, looking a certain way. */
  private face(spot: Spot, heading: number): void {
    this.stance = standAt(spot, this.head, heading - headingOf(this.camera.quaternion));
    this.board?.comeAlong();
  }

  /** Goes outside to look at the whole turtle, or back to the grass. */
  private travel({ outside, walker }: Journey): void {
    if (outside === this.outside || this.lids.blinking) return;
    void this.lids.blink(() => {
      this.outside = outside;
      const { at, heading } = portrait();
      this.face(outside ? at : walker.eye, outside ? heading : 0);
      this.floor = outside ? at.y - EYES_ABOVE_FLOOR : heightAt(walker.eye.x, walker.eye.z);
    });
  }

  private walk(dt: number, walker: Walker): void {
    const turn = this.flick.feed(this.hands.stick('right').x);
    if (turn !== 0) this.stance = turnAbout(this.stance, this.head, -turn * TURN);
    const { x, y } = this.hands.stick('left');
    const from = toWorld(this.stance, this.head);
    walker.place(from.x, from.z);
    const ahead = new Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    walker.yaw = headingOf(this.camera.quaternion) + this.stance.turn;
    walker.pitch = Math.asin(ahead.y);
    walker.steer({ forward: -y, side: x, hurry: false });
    walker.update(dt);
    this.stance = { ...this.stance, x: this.stance.x + walker.eye.x - from.x, z: this.stance.z + walker.eye.z - from.z };
    this.floor = damp(this.floor, heightAt(walker.eye.x, walker.eye.z), 10, dt);
  }

  // Hands

  /** Follows one hand each frame, taking turns, because looking for the ground is not free. */
  private point(): void {
    this.next = (this.next + 1) % this.hands.count;
    this.aim(this.next);
    const chosen = this.aims.find((a) => typeof a === 'string');
    this.board?.point(typeof chosen === 'string' ? chosen : null);
    const seen = this.aims.filter((a): a is Target => a !== null && typeof a !== 'string');
    const memory = seen.find((t) => t.kind === 'memory');
    this.events.over(memory?.kind === 'memory' ? memory.memory.id : null);
    const landing = this.outside ? undefined : seen.find((t) => t.kind === 'ground');
    this.hands.showLanding(landing?.kind === 'ground' ? new Vector3(landing.x, heightAt(landing.x, landing.z) + 0.05, landing.z) : null);
  }

  private aim(i: number): void {
    const ray = this.hands.pointing(i);
    const onBoard = ray && (this.board?.meet(ray) ?? null);
    if (onBoard !== null) {
      this.aims[i] = this.board?.choice ?? null;
      this.hands.reach(i, onBoard);
      return;
    }
    const found = ray && this.events.seek(ray.origin, ray.direction);
    const target = found?.kind === 'ground' && !isStandable(found.x, found.z) ? null : found;
    this.aims[i] = target;
    this.hands.reach(i, target?.distance ?? null);
  }

  private pick(i: number): void {
    if (!this.present) return;
    this.aim(i);
    const aim = this.aims[i];
    if (aim === null) return;
    if (aim === PUT_AWAY) {
      this.events.putAway();
      return;
    }
    if (typeof aim === 'string') {
      this.events.say(aim);
      return;
    }
    if (aim.kind !== 'ground') {
      this.events.choose(aim);
      return;
    }
    if (!this.outside) void this.lids.blink(() => (this.stance = standAt(aim, this.head, this.stance.turn)));
  }

  private tremble(dt: number, shaking: number): void {
    this.sinceTremble += dt;
    if (shaking < 0.002 || this.sinceTremble < TREMBLE_SECONDS) return;
    this.sinceTremble = 0;
    this.hands.tremble(shaking * 10, TREMBLE_SECONDS);
  }

  private leave(): void {
    this.present = false;
    this.scene.remove(this.rig, this.hands.ring);
    if (this.board) this.scene.remove(this.board.mesh);
    this.events.over(null);
    this.events.left();
  }
}
