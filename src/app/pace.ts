import { clamp } from '../shared/math';

const SAMPLE_FRAMES = 45;
/** A slow computer cannot wait for that many. */
const SAMPLE_SECONDS = 3;
/** Seconds to leave alone after a change, because changing size is itself a hitch. */
const SETTLE_SECONDS = 2;
/** Below this share of the screen's own rate a picture is slow, and above this one it is smooth. */
const SLOW = 0.83;
const SMOOTH = 0.975;
const AIM = 0.967;
const SMALLEST = 0.55;
/** How much smaller to draw once the graphics card has run out of room. */
const EASE_OFF = 0.75;
/** A single gap longer than this is a sleeping tab. One after another, they are a very slow computer. */
const ASLEEP = 0.25;

/** Longer steps than this make things jump. */
const LONGEST_STEP = 0.05;
/** The most time that may pass between two pictures. Anything longer was a sleeping tab. */
const LONGEST_GAP = 2;

/** Splits the time since the last picture into small steps, so that a slow picture never means a slow world. */
export function stepsOf(seconds: number): readonly number[] {
  const passed = clamp(seconds, 0, LONGEST_GAP);
  const count = Math.max(1, Math.ceil(passed / LONGEST_STEP));
  return Array.from({ length: count }, () => passed / count);
}

/** Watches the frame rate and suggests how sharp the picture can afford to be. */
export class Pace {
  scale = 1;
  private frames = 0;
  private spent = 0;
  private rest = SETTLE_SECONDS;
  /** The scale that last proved too much, so that it does not keep trying it. */
  private ceiling = 1;
  private wasLong = false;

  /** `rate` is how many pictures a second the screen shows. */
  constructor(private readonly rate = 60) {}

  /** Returns a new scale when it should change. */
  feed(seconds: number): number | null {
    const isLong = seconds > ASLEEP;
    const slept = isLong && !this.wasLong;
    this.wasLong = isLong;
    if (slept) return null;
    this.rest -= seconds;
    if (this.rest > 0) return null;
    this.frames++;
    this.spent += seconds;
    if (this.frames < SAMPLE_FRAMES && this.spent < SAMPLE_SECONDS) return null;
    const each = this.spent / this.frames;
    this.frames = this.spent = 0;
    const wanted = this.suggest(each);
    if (Math.abs(wanted - this.scale) < 0.02) return null;
    this.scale = wanted;
    this.rest = SETTLE_SECONDS;
    return wanted;
  }

  /** Takes a good step down for the rest of the visit, for a graphics card that has just given up. */
  easeOff(): void {
    this.scale = this.ceiling = Math.max(SMALLEST, this.scale * EASE_OFF);
    this.frames = this.spent = 0;
    this.rest = SETTLE_SECONDS;
  }

  private suggest(each: number): number {
    const speed = 1 / each / this.rate;
    if (speed < SLOW) {
      this.ceiling = this.scale - 0.04;
      // The work grows with the area, so the side shrinks by the square root.
      return clamp(this.scale * Math.sqrt(clamp(speed / AIM, 0.5, 0.95)), SMALLEST, 1);
    }
    return speed > SMOOTH ? clamp(this.scale + 0.06, SMALLEST, Math.max(SMALLEST, this.ceiling)) : this.scale;
  }
}
