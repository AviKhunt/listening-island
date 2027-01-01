import { Group, Vector3, type Quaternion } from 'three';
import type { Env } from '../render/env';
import { clamp, damp, lerp, smoothstep, TAU } from '../shared/math';
import { BLISS, FEELINGS, mixFeelings, type Feeling, type FeelingName } from './feelings';
import { Flippers } from './flippers';
import { Head, type HeadParts } from './head';
import { Spring } from './motion';
import { Neck } from './neck';
import { aim, HIDEOUT, neckPath } from './posture';
import { EYE } from './skull';

/** What the creature is doing with its whole body. */
export type Stance = 'asleep' | 'listening' | 'swimming';
export type Gesture = 'nod' | 'shake' | 'chuckle' | 'bow';

const GESTURE_SECONDS: Record<Gesture, number> = { nod: 1.9, shake: 2.4, chuckle: 1.7, bow: 3.4 };
const UP = new Vector3(0, 1, 0);
const REACH_OF_EYES = { yaw: 0.72, pitch: 0.42 } as const;

const SUNKEN = -46;
/** Radians. */
const LEANS_IN = 0.16;

/** Mossback: a head on a long neck, four flippers, and the timing that makes them feel alive. */
export class Creature {
  readonly group = new Group();
  readonly head: Head;
  /** 0 hidden beneath the clouds .. 1 fully risen. */
  rise = 0;
  /** Loudness of its voice right now, which moves the jaw. */
  voice = 0;
  /** How good the hand on its head feels, 0..1. */
  bliss = 0;
  /** Which side that hand is on, -1..1, because it leans into it. */
  handSide = 0;
  stance: Stance = 'asleep';
  private readonly neck: Neck;
  private readonly flippers: Flippers;
  private readonly place = { x: new Spring(HIDEOUT.x), y: new Spring(HIDEOUT.y), z: new Spring(HIDEOUT.z) };
  private readonly turn = { yaw: new Spring(0), pitch: new Spring(-0.2), roll: new Spring(0) };
  private readonly turned = new Spring(1);
  private readonly jaw = new Spring(0);
  private feeling: Feeling = FEELINGS.asleep;
  private wanted: Feeling = FEELINGS.asleep;
  private clock = 0;
  private blinkAt = 4;
  private glance: { readonly at: Vector3; readonly until: number; readonly isIdle: boolean } | null = null;
  private saccade = { yaw: 0, pitch: 0, until: 0 };
  private gesture: { readonly kind: Gesture; since: number } | null = null;
  private readonly before = new Vector3();

  constructor(env: Env, parts: HeadParts, trees?: Group) {
    this.group.name = 'creature';
    this.head = new Head(env, parts);
    if (trees) this.head.group.add(trees);
    this.neck = new Neck(env);
    this.flippers = new Flippers(env);
    this.group.add(this.head.group, this.neck.mesh, this.flippers.group);
  }

  get headAt(): Vector3 {
    return this.head.group.position;
  }

  feel(name: FeelingName): void {
    this.wanted = FEELINGS[name];
  }

  act(kind: Gesture): void {
    this.gesture = { kind, since: this.clock };
  }

  /** Looks at something other than the visitor for a while. */
  lookAt(at: Vector3, seconds: number): void {
    this.glance = { at: at.clone(), until: this.clock + seconds, isIdle: false };
  }

  /** Looks at something out of curiosity, unless there is something more important to see. */
  follow(at: Vector3, seconds: number): void {
    if (this.glance && !this.glance.isIdle) return;
    this.glance = { at: at.clone(), until: this.clock + seconds, isIdle: true };
  }

  update(dt: number, visitor: Vector3): void {
    this.clock += dt;
    if (this.glance && this.clock > this.glance.until) this.glance = null;
    const target = this.glance?.at ?? visitor;
    this.moveHead(dt, visitor, target);
    this.bendNeck();
    this.moveFace(dt, target);
    this.flippers.update(dt, this.stance === 'swimming' ? 1.15 : 0.85);
    // Asleep, everything that would give it away is hidden in the clouds.
    this.neck.mesh.visible = this.rise > 0;
    this.flippers.group.visible = this.rise > 0;
    this.flippers.group.position.y = (1 - smoothstep(0, 1, this.rise)) * SUNKEN;
  }

  private moveHead(dt: number, visitor: Vector3, target: Vector3): void {
    const turned = clamp(this.turned.step(this.stance === 'swimming' ? 0 : 1, 0.16, 1, dt));
    const { at, yaw, pitch } = aim(visitor, target, { turned, rise: this.rise, clock: this.clock });
    const t = this.clock;
    const extra = this.gestureOffset();
    const heavy = 0.24;
    this.place.x.step(at.x + Math.sin(t * 0.23) * 0.6, heavy, 1, dt);
    this.place.y.step(at.y + Math.sin(t * 0.38 + 1) * 0.42 + extra.lift, heavy * 1.3, 1, dt);
    this.place.z.step(at.z + Math.sin(t * 0.19 + 2) * 0.5, heavy, 1, dt);
    this.turn.yaw.step(yaw + Math.sin(t * 0.17) * 0.025 + extra.yaw, 0.34, 1, dt);
    this.turn.pitch.step(pitch + Math.sin(t * 0.29) * 0.018 + extra.pitch, 0.42, 1, dt);
    this.turn.roll.step(this.feeling.tilt + Math.sin(t * 0.21 + 0.6) * 0.022 - this.handSide * this.bliss * LEANS_IN, 0.3, 1, dt);

    const g = this.head.group;
    g.position.set(this.place.x.value, this.place.y.value, this.place.z.value);
    g.rotation.set(-this.turn.pitch.value, this.turn.yaw.value, this.turn.roll.value, 'YXZ');
    g.updateMatrixWorld();

    const speed = new Vector3().subVectors(g.position, this.before).divideScalar(Math.max(dt, 1e-3)).multiplyScalar(0.12).clampLength(0, 1.6);
    this.before.copy(g.position);
    this.head.swing.value.lerp(speed, 1 - Math.exp(-dt * 2.2));
  }

  private gestureOffset(): { yaw: number; pitch: number; lift: number } {
    if (!this.gesture) return { yaw: 0, pitch: 0, lift: 0 };
    const seconds = GESTURE_SECONDS[this.gesture.kind];
    const t = (this.clock - this.gesture.since) / seconds;
    if (t >= 1) {
      this.gesture = null;
      return { yaw: 0, pitch: 0, lift: 0 };
    }
    const fade = Math.sin(t * Math.PI);
    switch (this.gesture.kind) {
      case 'nod': return { yaw: 0, pitch: -Math.sin(t * TAU * 1.5) * 0.24 * fade, lift: 0 };
      case 'shake': return { yaw: Math.sin(t * TAU * 1.5) * 0.32 * fade, pitch: 0, lift: 0 };
      case 'chuckle': return { yaw: 0, pitch: 0.12 * fade, lift: Math.abs(Math.sin(t * TAU * 2.5)) * 0.9 * fade };
      case 'bow': return { yaw: 0, pitch: -0.5 * fade, lift: -3 * fade };
    }
  }

  private bendNeck(): void {
    const { matrixWorld } = this.head.group;
    this.neck.bend(neckPath(matrixWorld, clamp(this.turned.value)), UP, new Vector3(0, 1, 0).transformDirection(matrixWorld));
  }

  private moveFace(dt: number, target: Vector3): void {
    this.feeling = mixFeelings(this.feeling, this.wanted, 1 - Math.exp(-dt * 2.4));
    const f = mixFeelings(this.feeling, BLISS, this.bliss);
    const blink = this.blink();
    const open = this.jaw.step(clamp(this.voice), 5, 0.8, dt);
    this.head.openJaw(clamp(open) * 0.62);
    this.head.brow.value.set(f.brow + this.voice * 0.12, f.worry, f.smile);
    this.head.pupil.value = damp(this.head.pupil.value, f.pupil, 3, dt);
    this.head.wake.value = smoothstep(-0.2, 0.25, this.feeling.upper);
    if (this.clock > this.saccade.until) {
      const wide = 0.05;
      this.saccade = { yaw: (Math.random() - 0.5) * wide, pitch: (Math.random() - 0.5) * wide * 0.6, until: this.clock + 0.6 + Math.random() * 2.4 };
    }
    this.head.eyes.forEach((eye) => {
      eye.lids.value.set(lerp(f.upper, -0.32, blink), lerp(f.lower, 0.26, blink), f.slant, f.squint);
      eye.group.updateMatrixWorld();
      const inSocket = target.clone().applyMatrix4(eye.group.matrixWorld.clone().invert());
      const yaw = clamp(Math.atan2(inSocket.x, inSocket.z), -REACH_OF_EYES.yaw, REACH_OF_EYES.yaw);
      const pitch = clamp(Math.atan2(inSocket.y, Math.hypot(inSocket.x, inSocket.z)), -REACH_OF_EYES.pitch, REACH_OF_EYES.pitch);
      eye.look(yaw + this.saccade.yaw, pitch + this.saccade.pitch);
    });
  }

  /** Slow, unhurried blinks. Returns how closed the eyes are. */
  private blink(): number {
    const since = this.clock - this.blinkAt;
    if (since < 0) return 0;
    const down = 0.26;
    const hold = 0.08;
    const lift = 0.5;
    if (since > down + hold + lift) {
      this.blinkAt = this.clock + 3.2 + Math.random() * 5.5;
      return 0;
    }
    if (since < down) return smoothstep(0, down, since);
    return 1 - smoothstep(down + hold, down + hold + lift, since);
  }

  /** Where the space between its eyes is, for sound and for looking at. */
  gazePoint(): Vector3 {
    return this.head.group.localToWorld(new Vector3(0, EYE.y, EYE.z + 1));
  }

  facing(): Quaternion {
    return this.head.group.quaternion;
  }
}
