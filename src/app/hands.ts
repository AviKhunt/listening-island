import { Vector3, type PerspectiveCamera } from 'three';
import type { Memory } from '../mind/memory';
import type { Keepsakes } from '../world/keepsakes';
import type { ControlEvents, Gaze } from './controls';
import { targetAlong, type Target } from './pointing';
import { inSight } from './sight';
import { clamp } from '../shared/math';
import type { Stage } from './stage';
import type { Timeline } from './timeline';
import type { Views } from './views';
import type { Steering, Walker } from './walker';

const ORBIT_SPEED = 0.0052;
/** Radians a second while a key is held, and for each press of a button. */
const [TURN_SPEED, TILT_SPEED] = [1.5, 0.8];
const [TURN_STEP, TILT_STEP, STEP_SECONDS] = [Math.PI / 6, Math.PI / 12, 0.4];
/** How far in front of the visitor the thing is that Mossback looks at, in metres, and for how long it stays interesting. */
const [POINTED_AT, INTERESTED_SECONDS] = [13, 1.6];

/** Turns how far a hand is from the middle of its face into a share of the head. */
const HEAD_SIDE = 2.4;

/** The world that can be looked at, walked on and touched. */
export interface World {
  readonly canvas: HTMLCanvasElement;
  readonly camera: PerspectiveCamera;
  readonly views: Views;
  readonly walker: Walker;
  readonly stage: Stage;
  readonly keepsakes: Keepsakes;
  readonly timeline: Timeline;
}

export interface HandEvents {
  isAwake(): boolean;
  /** Whether somebody is in the middle of saying something, and should not be spoken to. */
  isBusy(): boolean;
  /** Whether movement makes this visitor dizzy. */
  isStill(): boolean;
  head(): void;
  memory(memory: Memory): void;
  splash(): void;
  /** A hand went over its head by this share of the height of the screen. `side` is where on the head, -1..1. */
  stroked(distance: number, side: number): void;
}

/** Turns what the visitor does into looking, walking and touching. */
export class Hands {
  private steering: Steering = { forward: 0, side: 0, hurry: false };
  private gaze: Gaze = { left: 0, up: 0 };
  /** Where the pointer was, if that was on its head. */
  private resting: { readonly x: number; readonly y: number } | null = null;

  constructor(private readonly world: World, private readonly events: HandEvents) {}

  controls(): ControlEvents {
    const { views, camera, walker } = this.world;
    return {
      look: (dx, dy) => {
        // On the ground the world follows the finger exactly.
        const perPixel = views.flying ? ORBIT_SPEED : (camera.fov * Math.PI) / 180 / inSight().height;
        this.lookAround(dx * perPixel, dy * perPixel);
      },
      grips: (x, y) => this.isOnHead(x, y),
      stroke: (distance, x, y) => this.isOnHead(x, y) && this.stroke(distance, x),
      gaze: (gaze) => (this.gaze = gaze),
      tap: (x, y) => this.touch(x, y),
      hover: (x, y) => this.hover(x, y),
      zoom: (factor) => views.flying && views.zoom(factor),
      steer: (steering) => {
        this.steering = steering;
        walker.steer(steering);
      },
    };
  }

  /** Whatever a thumbstick was doing in a headset ends there. */
  resume(): void {
    this.world.walker.steer(this.steering);
  }

  /** One press of a button turns by a fixed amount: smoothly, or at once for people who get dizzy. */
  turnBy(left: number, up: number): void {
    const [yaw, pitch] = [left * TURN_STEP, up * TILT_STEP];
    if (this.events.isStill()) {
      this.lookAround(yaw, pitch);
      return;
    }
    let turned = 0;
    void this.world.timeline.tween(STEP_SECONDS, (share) => {
      this.lookAround(yaw * (share - turned), pitch * (share - turned));
      turned = share;
    });
  }

  /** Mossback looks at what the visitor points at, anywhere on the page. */
  follow(px: number, py: number): void {
    const { stage, camera, views } = this.world;
    if (!this.events.isAwake() || views.flying) return;
    stage.creature?.follow(this.towards(px, py).multiplyScalar(POINTED_AT).add(camera.position), INTERESTED_SECONDS);
  }

  /** Keys that are held go on turning the head, and steer whoever floats outside. */
  update(dt: number, hasLenses: boolean): void {
    const { views } = this.world;
    const { gaze, steering } = this;
    if (hasLenses) return;
    if (gaze.left !== 0 || gaze.up !== 0) this.lookAround(gaze.left * TURN_SPEED * dt, gaze.up * TILT_SPEED * dt);
    if (!views.flying) return;
    if (steering.side) views.look(-steering.side * dt * 0.9, 0);
    if (steering.forward) views.zoom(1 - steering.forward * dt * 0.7);
  }

  /** What can be touched along a line of sight. Before Mossback wakes, only the ground. */
  seek(eye: Vector3, direction: Vector3): Target | null {
    const { stage, keepsakes } = this.world;
    const awake = this.events.isAwake();
    return targetAlong(eye, direction, {
      head: (awake && stage.creature?.gazePoint()) || null,
      memoryAlong: (from, towards) => (awake ? keepsakes.along(from, towards) : null),
    });
  }

  choose(target: Target): void {
    // Whoever is speaking should not be spoken to.
    if (this.events.isBusy() && (target.kind === 'head' || target.kind === 'memory')) return;
    if (target.kind === 'head') this.events.head();
    else if (target.kind === 'memory') this.events.memory(target.memory);
    else if (target.kind === 'water') {
      this.world.stage.pond.touch(target.x, target.z);
      this.events.splash();
    } else this.world.walker.walkTo(target.x, target.z);
  }

  /** Turns the visitor's head, or carries them round the island when they are floating outside it. */
  private lookAround(left: number, up: number): void {
    const { views, walker } = this.world;
    (views.flying ? views : walker).look(left, up);
  }

  /** Which way somebody looks who looks at this place on the screen. */
  towards(px: number, py: number): Vector3 {
    const { camera, canvas } = this.world;
    // Measured on the picture itself. While a keyboard covers the page, browsers disagree about where the page begins.
    const { left, top, width, height } = canvas.getBoundingClientRect();
    return new Vector3(((px - left) / width) * 2 - 1, 1 - ((py - top) / height) * 2, 0.5).unproject(camera).sub(camera.position).normalize();
  }

  private touch(px: number, py: number): void {
    const { camera, views } = this.world;
    const target = this.seek(camera.position, this.towards(px, py));
    if (target && (target.kind === 'head' || !views.flying)) this.choose(target);
  }

  private hover(px: number, py: number): void {
    const { camera, canvas, keepsakes, views } = this.world;
    const target = views.flying ? null : this.seek(camera.position, this.towards(px, py));
    keepsakes.highlight(target?.kind === 'memory' ? target.memory.id : null);
    canvas.classList.toggle('over-memory', target?.kind === 'memory');
    canvas.classList.toggle('over-head', target?.kind === 'head');
    // Nobody has to hold a button down to stroke a turtle.
    if (target?.kind === 'head' && this.resting && !this.events.isBusy()) this.stroke(Math.hypot(px - this.resting.x, py - this.resting.y), px);
    this.resting = target?.kind === 'head' ? { x: px, y: py } : null;
  }

  private isOnHead(px: number, py: number): boolean {
    const { camera, views } = this.world;
    return !views.flying && !this.events.isBusy() && this.seek(camera.position, this.towards(px, py))?.kind === 'head';
  }

  private stroke(distance: number, px: number): void {
    const { camera, canvas, stage } = this.world;
    const { left, width, height } = canvas.getBoundingClientRect();
    const middle = stage.creature?.gazePoint().project(camera).x ?? 0;
    this.events.stroked(distance / height, clamp((((px - left) / width) * 2 - 1 - middle) * (width / height) * HEAD_SIDE, -1, 1));
  }
}
