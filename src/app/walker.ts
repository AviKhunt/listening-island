import { Vector3 } from 'three';
import { clamp, damp, TAU, wrapDelta } from '../shared/math';
import type { Trunk } from '../world/forest';
import { heightAt, isStandable, pathAt, SPAWN, step, waterDepthAt, type Spot } from '../world/shell';

export const EYE_HEIGHT = 1.65;
const WALK = 2.6;
const RUN = 5.4;
const BODY = 0.35;
const STRIDE = 1.55;
const HIGHEST_LOOK = 1.35;
/** Share of the pace that is kept while going round a trunk. */
const ROUND_TRUNKS = 0.8;
const ARRIVED = 0.3;
/** After this long without getting closer, a place is taken to be out of reach. */
const PATIENCE = 0.8;
const FAR_AHEAD = 40;
/** A corner on the way counts as turned from this far off. */
const CORNER = 1.2;
const NEXT_CORNER_IN_SIGHT = 4;
/** Close enough to the end to stop watching the way and look at the view. */
const NEARLY_THERE = 6;
const ADMIRING_SECONDS = 4;
const TURN_BACK_SECONDS = 3;

export interface Steering {
  /** -1..1 each. */
  readonly forward: number;
  readonly side: number;
  readonly hurry: boolean;
}

export type Surface = 'grass' | 'path' | 'water';

interface Goal extends Spot {
  /** Where to go after this. */
  readonly rest: readonly Spot[];
  /** What there is to see at the end, for a visitor who is being shown round. */
  readonly view: (() => Vector3) | null;
  nearest: number;
  since: number;
}

const goalOf = ([next, ...rest]: readonly Spot[], view: Goal['view']): Goal => ({ x: next.x, z: next.z, rest, view, nearest: Infinity, since: 0 });

const lengthOf = (way: readonly Spot[]): number => way.slice(1).reduce((sum, spot, i) => sum + Math.hypot(spot.x - way[i].x, spot.z - way[i].z), 0);

const STILL: Steering = { forward: 0, side: 0, hurry: false };

/** Someone standing on the shell: where they are, which way they look, and how they get about. */
export class Walker {
  readonly eye = new Vector3(SPAWN.x, heightAt(SPAWN.x, SPAWN.z) + EYE_HEIGHT, SPAWN.z);
  /** 0 looks towards the head. Positive turns left. */
  yaw = 0;
  pitch = 0.06;
  /** Metres a second. */
  speed = 0;
  onStep: (surface: Surface) => void = () => undefined;

  private steering = STILL;
  private readonly velocity = { x: 0, z: 0 };
  private goal: Goal | null = null;
  private attention: { readonly at: Vector3; left: number; readonly back: Vector3 | null } | null = null;
  private strides = 0;

  /** `trunks` are walked round, and can be replaced when something new has grown. */
  constructor(public trunks: readonly Trunk[]) {}

  steer(steering: Steering): void {
    this.steering = steering;
    if (steering.forward === 0 && steering.side === 0) return;
    if (this.goal?.view) this.attention = null;
    this.goal = null;
  }

  look(yaw: number, pitch: number): void {
    this.attention = null;
    if (this.goal) this.goal = { ...this.goal, view: null };
    this.yaw = (this.yaw + yaw) % TAU;
    this.pitch = clamp(this.pitch + pitch, -HIGHEST_LOOK, HIGHEST_LOOK);
  }

  /** Sets the visitor down somewhere without a step in between. */
  place(x: number, z: number): void {
    this.goal = null;
    this.eye.set(x, heightAt(x, z) + EYE_HEIGHT, z);
  }

  walkTo(x: number, z: number): void {
    this.goal = goalOf([{ x, z }], null);
  }

  /** Is shown the way to somewhere, and then what there is to see. Looking around on the way is always allowed. */
  visit(way: readonly Spot[], view: () => Vector3): void {
    this.goal = goalOf(way, view);
  }

  /** Looks straight at something, without turning towards it first. */
  behold(at: Vector3): void {
    const to = at.clone().sub(this.eye);
    this.attention = null;
    this.yaw = Math.atan2(-to.x, -to.z);
    this.pitch = clamp(Math.atan2(to.y, Math.hypot(to.x, to.z)), -HIGHEST_LOOK, HIGHEST_LOOK);
  }

  /** Turns gently towards something for a while, unless the visitor looks elsewhere. */
  face(at: Vector3, seconds: number): void {
    this.attention = { at: at.clone(), left: seconds, back: null };
  }

  /** Looks at something for a while, then back at whatever was in view before the first of several glances. */
  glance(at: Vector3, seconds: number): void {
    this.attention = { at: at.clone(), left: seconds, back: this.attention?.back ?? this.eye.clone().addScaledVector(this.ahead(), FAR_AHEAD) };
  }

  /** Has seen enough, however long the glance was meant to last. */
  lookBack(): void {
    if (this.attention?.back) this.attention = { ...this.attention, left: 0 };
  }

  ahead(): Vector3 {
    const level = Math.cos(this.pitch);
    return new Vector3(-Math.sin(this.yaw) * level, Math.sin(this.pitch), -Math.cos(this.yaw) * level);
  }

  update(dt: number): void {
    this.attend(dt);
    const wish = this.goal ? this.towardsGoal(dt) : this.fromSteering();
    this.velocity.x = damp(this.velocity.x, wish.x, 9, dt);
    this.velocity.z = damp(this.velocity.z, wish.z, 9, dt);
    const { eye } = this;
    const [sx, sz] = step(eye.x, eye.z, this.velocity.x * dt, this.velocity.z * dt);
    const [x, z] = this.besideTrees(sx, sz);
    const moved = Math.hypot(x - eye.x, z - eye.z);
    this.speed = damp(this.speed, moved / Math.max(dt, 1e-4), 14, dt);
    this.countSteps(moved, x, z);
    const bob = Math.sin((this.strides / STRIDE) * TAU) * 0.022 * clamp(this.speed / WALK);
    eye.set(x, damp(eye.y, heightAt(x, z) + EYE_HEIGHT + bob, 12, dt), z);
  }

  private fromSteering(): { readonly x: number; readonly z: number } {
    const { forward, side, hurry } = this.steering;
    const length = Math.max(1, Math.hypot(forward, side));
    const pace = (hurry ? RUN : WALK) / length;
    const [s, c] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    return { x: (-s * forward + c * side) * pace, z: (-c * forward - s * side) * pace };
  }

  private towardsGoal(dt: number): { readonly x: number; readonly z: number } {
    const { eye, goal } = this;
    if (!goal) return { x: 0, z: 0 };
    const [dx, dz] = [goal.x - eye.x, goal.z - eye.z];
    const distance = Math.hypot(dx, dz);
    if (distance < goal.nearest - 0.05) {
      goal.nearest = distance;
      goal.since = 0;
    } else goal.since += dt;
    if (goal.rest.length > 0 && distance < CORNER) {
      this.goal = goalOf(goal.rest, goal.view);
      return this.towardsGoal(dt);
    }
    if (distance < ARRIVED || goal.since > PATIENCE) {
      this.goal = null;
      return { x: 0, z: 0 };
    }
    const left = distance + lengthOf([goal, ...goal.rest]);
    this.lookAhead(goal, distance, left);
    const pace = Math.min(left > 9 ? RUN : WALK * 1.15, left * 3);
    return { x: (dx / distance) * pace, z: (dz / distance) * pace };
  }

  private lookAhead({ x, z, rest, view }: Goal, distance: number, left: number): void {
    if (!view) return;
    const corner = distance < NEXT_CORNER_IN_SIGHT && rest.length > 0 ? rest[0] : { x, z };
    this.face(left < NEARLY_THERE ? view() : new Vector3(corner.x, this.eye.y, corner.z), ADMIRING_SECONDS);
  }

  /** Walking into a trunk goes round it, on whichever side the walk already leans towards. */
  private besideTrees(x: number, z: number): readonly [number, number] {
    const tree = this.trunks.find((t) => Math.hypot(x - t.x, z - t.z) < t.radius + BODY);
    if (!tree) return [x, z];
    const { eye } = this;
    const [dx, dz] = [x - eye.x, z - eye.z];
    const angle = Math.atan2(eye.z - tree.z, eye.x - tree.x);
    const side = dz * Math.cos(angle) - dx * Math.sin(angle) < 0 ? -1 : 1;
    const reach = tree.radius + BODY;
    const round = angle + (side * Math.hypot(dx, dz) * ROUND_TRUNKS) / reach;
    const [ox, oz] = [tree.x + Math.cos(round) * reach, tree.z + Math.sin(round) * reach];
    return isStandable(ox, oz) ? [ox, oz] : [eye.x, eye.z];
  }

  private countSteps(moved: number, x: number, z: number): void {
    const before = Math.floor(this.strides / (STRIDE / 2));
    this.strides += moved;
    if (Math.floor(this.strides / (STRIDE / 2)) === before) return;
    this.onStep(waterDepthAt(x, z) > 0.03 ? 'water' : pathAt(x, z) > 0.4 ? 'path' : 'grass');
  }

  private attend(dt: number): void {
    if (!this.attention) return;
    const d = new Vector3().subVectors(this.attention.at, this.eye);
    const yaw = Math.atan2(-d.x, -d.z);
    const pitch = Math.atan2(d.y, Math.hypot(d.x, d.z));
    this.yaw += wrapDelta(this.yaw, yaw, TAU) * (1 - Math.exp(-dt * 1.9));
    this.pitch = damp(this.pitch, clamp(pitch, -HIGHEST_LOOK, HIGHEST_LOOK), 1.9, dt);
    this.attention.left -= dt;
    const { left, back } = this.attention;
    if (left <= 0) this.attention = back && { at: back, left: TURN_BACK_SECONDS, back: null };
  }
}
