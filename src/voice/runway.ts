/** Until measured, assume a computer that talks faster than it listens. */
const LIKELY_SPEED = 2;
/** Seconds of speech to have ready at all times, to ride out a stutter. */
const MARGIN = 0.6;
/** Estimates of how long a sentence will be are never exact. */
const CAUTION = 1.2;
/** A sentence that has not ended yet has at least this many seconds left. */
const AT_LEAST = 0.3;
/** A computer can become busy at any moment, so the last few pieces count as much as all of them together. */
const LATELY = 5;

interface Arrival {
  readonly at: number;
  /** Seconds of sound that had been made by then. */
  readonly made: number;
}

const speedSince = (before: Arrival, now: Arrival): number => (now.at > before.at ? (now.made - before.made) / (now.at - before.at) : Infinity);

/** Knows how fast a voice is being made, and whether it can be played yet without running dry before the end. */
export class Runway {
  private speed = LIKELY_SPEED;
  private arrivals: readonly Arrival[] = [];
  private first: Arrival | null = null;

  /** A new sentence. How fast the last one was made is the best guess for this one. */
  begin(): void {
    this.first = null;
    this.arrivals = [];
  }

  /** Tells it that a piece of sound came in at this time, both in seconds. */
  arrived(seconds: number, at: number): void {
    const now: Arrival = { at, made: this.made + seconds };
    this.arrivals = [...this.arrivals, now].slice(-LATELY);
    this.first ??= now;
    const speed = Math.min(speedSince(this.first, now), speedSince(this.arrivals[0], now));
    if (Number.isFinite(speed)) this.speed = speed;
  }

  /**
   * Whether the rest of a sentence of about `expected` seconds will be made before it is needed,
   * when there are `ahead` seconds left to listen to and it is played at this pace.
   */
  lasts(expected: number, pace: number, ahead: number): boolean {
    const left = Math.max(AT_LEAST, expected * CAUTION - this.made);
    const late = left / this.speed - left / pace;
    return ahead >= MARGIN + Math.max(0, late);
  }

  private get made(): number {
    return this.arrivals.at(-1)?.made ?? 0;
  }
}
