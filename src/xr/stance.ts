import { clamp, TAU, wrapDelta } from '../shared/math';
import type { Spot } from '../world/shell';

/** How far someone has to turn from a thing that follows them before it comes round. */
const TURNED_AWAY = 0.7;
const FACING = 0.06;
const COMES_ROUND = 4;

/** Where the visitor's own room has been set down in the world, and which way it faces. */
export interface Stance extends Spot {
  /** Radians. Positive turns left. */
  readonly turn: number;
}

/** Where a place in the room is in the world. */
export function toWorld({ x, z, turn }: Stance, inRoom: Spot): Spot {
  const [s, c] = [Math.sin(turn), Math.cos(turn)];
  return { x: x + c * inRoom.x + s * inRoom.z, z: z - s * inRoom.x + c * inRoom.z };
}

/** Sets the room down so that whoever stands at this place in it finds themselves at `spot`. */
export function standAt(spot: Spot, inRoom: Spot, turn: number): Stance {
  const offset = toWorld({ x: 0, z: 0, turn }, inRoom);
  return { x: spot.x - offset.x, z: spot.z - offset.z, turn };
}

/** Turns the world about someone's head, so that they do not slide while it turns. */
export const turnAbout = (stance: Stance, head: Spot, by: number): Stance => standAt(toWorld(stance, head), head, stance.turn + by);

/** Keeps something in front of a person, yet still enough to read while they glance about. */
export class Tether {
  private bearing: number | null = null;
  private turning = false;

  /** Which way the thing is from them, given which way they face. */
  follow(heading: number, dt: number): number {
    this.bearing ??= heading;
    const away = wrapDelta(this.bearing, heading, TAU);
    if (Math.abs(away) > TURNED_AWAY) this.turning = true;
    if (Math.abs(away) < FACING) this.turning = false;
    if (this.turning) this.bearing += away * clamp(dt * COMES_ROUND);
    return this.bearing;
  }

  /** Forgets where it was, so that it is straight ahead the next time anyone looks. */
  release(): void {
    this.bearing = null;
    this.turning = false;
  }
}
