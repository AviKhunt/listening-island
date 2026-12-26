import { clamp } from '../shared/math';

/** Until measured, assume a computer that talks faster than it listens. */
const LIKELY_SPEED = 2;
const LONGEST_WAIT = 6;
/** Even quick voices get a moment, to ride out a stutter. */
const MARGIN = 0.1;
/** Estimates of how long a sentence will be are never exact. */
const CAUTION = 1.15;

/** Decides how long to let a slow voice run ahead before playing it, so that it does not run dry mid-sentence. */
export class Runway {
  private speed = LIKELY_SPEED;
  private firstAt: number | null = null;
  private madeSince = 0;

  begin(): void {
    this.firstAt = null;
    this.madeSince = 0;
  }

  /** Tells it that a piece of sound came in at this time, both in seconds. */
  arrived(seconds: number, at: number): void {
    if (this.firstAt === null) {
      this.firstAt = at;
      return;
    }
    this.madeSince += seconds;
    const took = at - this.firstAt;
    if (took > 0) this.speed = this.madeSince / took;
  }

  /** Seconds to hold back a sentence that will be about this long, played at this pace. */
  hold(seconds: number, pace: number): number {
    const making = (seconds * CAUTION) / this.speed;
    const lasting = seconds / pace;
    return clamp(making - lasting, 0, LONGEST_WAIT - MARGIN) + MARGIN;
  }
}
