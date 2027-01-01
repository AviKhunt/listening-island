import { PerspectiveCamera, Quaternion, Vector3 } from 'three';
import { clamp, damp, lerp, noise2 } from '../shared/math';
import type { Walker } from './walker';

interface Orbit {
  /** 0 is in front of the head. Positive goes round to its left. */
  readonly yaw: number;
  readonly pitch: number;
  readonly distance: number;
}

/** Waiting with the sun behind the island, while the title is up. */
const OPENING: Orbit = { yaw: -1.22, pitch: 0.15, distance: 114 };
/** Seen from ahead and to one side, where its face is. */
const PORTRAIT: Orbit = { yaw: 0.75, pitch: 0.3, distance: 116 };
/** A narrow picture only holds all of it from nearer the front, with the body stretching away behind the head. */
const NARROW_PORTRAIT: Orbit = { yaw: 0.48, pitch: 0.42, distance: 116 };

const FLIGHT_SECONDS = 7;
const CENTRE = new Vector3(0, -2, -15);
const NEAREST = 62;
const FURTHEST = 190;
const DRIFT = 0.028;
const SWAY = 0.17;
/** After this long without a drag, the view starts to circle again. */
const IDLE_SECONDS = 3;
/** How quickly the picture glides to where there is room for it. */
const LEAN_PACE = 2.6;
/** Too little to be seen. */
const A_TRACE = 0.001;

interface Framing {
  readonly fov: number;
  /** How many times further out to float, so that the whole island fits. */
  readonly further: number;
  /** How far to slide the picture right and up to leave room for the title, as shares of the screen. */
  readonly aside: number;
  readonly above: number;
}

/** The title goes beside the island on a wide screen, and under it on a tall one. */
function framing(aspect: number): Framing {
  if (aspect < 1) return { fov: 74, further: Math.max(1.2, 0.65 / aspect), aside: -0.068 / aspect, above: 0.17 };
  return { fov: 58, further: Math.max(1, 1.62 / aspect), aside: 0.16, above: 0.02 };
}

/** Where to float, and which way to face, to see all of it from its better side. */
export function portrait(): { readonly at: Vector3; readonly heading: number } {
  const { yaw, pitch, distance } = PORTRAIT;
  const at = new Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(distance).add(CENTRE);
  return { at, heading: Math.atan2(at.x - CENTRE.x, at.z - CENTRE.z) };
}

const ease = (t: number): number => t * t * t * (t * (6 * t - 15) + 10);

/** Decides where the camera is: behind your eyes, or far out in the sky looking back. */
export class Views {
  /** Metres of trembling, for when the ground shakes. */
  shake = 0;
  /** Cuts instead of flying, and holds still when nobody is moving it, for people who get dizzy. */
  still = false;
  /** Where there is room beside the text of a website, as shares of the picture from its middle. Null for where the title leaves it. */
  lean: { readonly aside: number; readonly above: number } | null = null;
  private opening = true;
  private away = 1;
  private yaw = OPENING.yaw;
  private pitch = OPENING.pitch;
  private distance = OPENING.distance;
  private wantedDistance = OPENING.distance;
  private idle = IDLE_SECONDS;
  /** Where the picture has been moved to, and how much that counts. */
  private leaning = { aside: 0, above: 0, share: 0 };
  private clock = 0;
  private width = 1;
  private height = 1;
  private frame = framing(1);
  private landed: (() => void) | null = null;
  private readonly standing = new PerspectiveCamera();
  private readonly orbiting = new PerspectiveCamera();
  private readonly turn = new Quaternion();

  /** Whether the visitor is looking at the island from outside. */
  get flying(): boolean {
    return this.away > 0.5;
  }

  /** Whether the screen is taller than it is wide. */
  get narrow(): boolean {
    return this.width < this.height;
  }

  look(yaw: number, pitch: number): void {
    this.yaw += yaw;
    this.pitch = clamp(this.pitch + pitch, -0.32, 1.35);
    this.idle = 0;
  }

  zoom(factor: number): void {
    this.wantedDistance = clamp(this.wantedDistance * factor, NEAREST, FURTHEST);
    this.idle = 0;
  }

  /** Leaves the opening view. Resolves with both feet on the grass. */
  descend(): Promise<void> {
    if (!this.opening) return Promise.resolve();
    this.opening = false;
    return new Promise((resolve) => (this.landed = resolve));
  }

  fit(camera: PerspectiveCamera, width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.frame = framing(width / height);
    camera.aspect = width / height;
    camera.fov = this.frame.fov;
    camera.updateProjectionMatrix();
  }

  update(dt: number, fly: boolean, walker: Walker, camera: PerspectiveCamera): void {
    this.clock += dt;
    this.idle += dt;
    const step = this.still ? 1 : dt / FLIGHT_SECONDS;
    this.away = clamp(this.away + (fly || this.opening ? step : -step));
    if (this.away === 0) this.land();
    this.circle(dt);

    this.standing.position.copy(walker.eye);
    this.standing.rotation.set(walker.pitch, walker.yaw, 0, 'YXZ');
    const reach = this.distance * this.frame.further;
    const level = Math.cos(this.pitch) * reach;
    this.orbiting.position.set(Math.sin(this.yaw) * level, Math.sin(this.pitch) * reach, -Math.cos(this.yaw) * level).add(CENTRE);
    this.orbiting.lookAt(CENTRE);

    const k = ease(this.away);
    // Turning a little ahead of moving lets you watch the ground fall away.
    const turned = ease(clamp(this.away * 1.25));
    camera.position.lerpVectors(this.standing.position, this.orbiting.position, k);
    camera.position.y += Math.sin(k * Math.PI) * 20 + Math.sin(this.away * Math.PI) * 5;
    camera.quaternion.copy(this.turn.slerpQuaternions(this.standing.quaternion, this.orbiting.quaternion, turned));
    this.makeRoom(dt, camera, k);
    this.tremble(camera);
  }

  /** Whoever leaves the ground next sees its better side first. */
  private land(): void {
    this.landed?.();
    this.landed = null;
    const { yaw, pitch, distance } = this.narrow ? NARROW_PORTRAIT : PORTRAIT;
    [this.yaw, this.pitch, this.distance, this.wantedDistance] = [yaw, pitch, distance, distance];
  }

  private circle(dt: number): void {
    const settled = this.still ? 0 : clamp((this.idle - IDLE_SECONDS) / 3);
    // Behind the title it only sways, so that the sun stays where it is. A narrow picture circles towards the face, not away from it.
    const drift = this.narrow ? -DRIFT : DRIFT;
    this.yaw += (this.opening ? Math.cos(this.clock * 0.09) * 0.09 * SWAY : drift) * dt * settled;
    this.distance = damp(this.distance, this.wantedDistance, 5, dt);
  }

  /** Slides the picture aside while the title is up, or for the text of a website, the way a view camera shifts its lens. */
  private makeRoom(dt: number, camera: PerspectiveCamera, k: number): void {
    const { width, height, frame } = this;
    const before = this.leaning;
    const wanted = this.lean ?? before;
    // Somebody who gets dizzy sees it there at once. So does everybody for whom it was nowhere before.
    const glide = (from: number, to: number): number => (this.still ? to : damp(from, to, LEAN_PACE, dt));
    const share = glide(before.share, this.lean ? 1 : 0);
    const isNew = before.share < A_TRACE;
    this.leaning = { share, aside: isNew ? wanted.aside : glide(before.aside, wanted.aside), above: isNew ? wanted.above : glide(before.above, wanted.above) };
    const title = this.opening || this.landed ? k : 0;
    const aside = lerp(frame.aside * title, this.leaning.aside, share);
    const above = lerp(frame.above * title, this.leaning.above, share);
    if (Math.abs(aside) + Math.abs(above) < A_TRACE) {
      if (camera.view?.enabled) camera.clearViewOffset();
      return;
    }
    camera.setViewOffset(width, height, -aside * width, above * height, width, height);
  }

  private tremble(camera: PerspectiveCamera): void {
    if (this.shake < 0.0005 || this.still) return;
    const wobble = (row: number): number => (noise2(this.clock * 13, row) - 0.5) * 2 * this.shake;
    camera.position.x += wobble(1);
    camera.position.y += wobble(7);
    camera.rotateZ(wobble(13) * 0.12);
  }
}
