import { smoothstep } from '../shared/math';
import type { Realm } from './state';

const ENTER_SECONDS = 2.4;
const HIDDEN_SECONDS = 1;
const LEAVE_SECONDS = 3.6;
/** How long the cloud takes to go once somebody asks for less movement in the middle of it. */
const CLEARING_SECONDS = 0.8;

/** Which realm lies above which. */
export const HEIGHTS: Readonly<Record<Realm, number>> = { sea: 0, sky: 1, space: 2 };

/** Travel between realms: into the clouds in one place, out of them in another. */
export class Passage {
  /** How deep in cloud the visitor is. At 1 nothing else can be seen. */
  depth = 0;
  /** 1 on the way up, -1 on the way down. */
  climb = 0;
  private clock: number | null = null;

  constructor(public here: Realm) {}

  update(dt: number, wanted: Realm): void {
    // What is left of a trip that was cut short goes first.
    if (this.clock === null && this.depth > 0) return this.clear(dt);
    if (this.clock === null && wanted === this.here) return;
    if (this.clock === null) this.climb = Math.sign(HEIGHTS[wanted] - HEIGHTS[this.here]);
    this.clock = (this.clock ?? 0) + dt;
    const leaving = this.clock - ENTER_SECONDS - HIDDEN_SECONDS;
    if (leaving < 0) {
      this.depth = smoothstep(0, ENTER_SECONDS, this.clock);
      if (this.depth >= 1) this.here = wanted;
      return;
    }
    this.depth = 1 - smoothstep(0, LEAVE_SECONDS, leaving);
    if (leaving >= LEAVE_SECONDS) this.clock = null;
  }

  /** The same without a trip, for visitors who want less movement. Cloud they are already in clears softly. */
  skip(dt: number, wanted: Realm): void {
    this.here = wanted;
    this.clock = null;
    this.clear(dt);
  }

  private clear(dt: number): void {
    this.depth = Math.max(0, this.depth - dt / CLEARING_SECONDS);
  }
}
