import { clamp, damp, smoothstep } from '../shared/math';

/** How far a hand has to go, as a share of the height of the screen, until nothing could be better. */
const FAR_ENOUGH = 0.8;
/** How much of it has worn off after a second without a hand. */
const WEARS_OFF = 0.4;
/** Less than this may have been an accident, and with this its eyes are closed. */
const [PASSING_BY, MEANT] = [0.35, 0.9];
/** How quickly its eyes close, and open again. */
const PACE = 3.2;
/** From here on it has noticed, and below this it is over. */
const [NOTICED, OVER] = [0.5, 0.12];
/** Seconds before it says something about it again. */
const SAID_ENOUGH = 30;
const IMAGINED_SECONDS = 5;

/** Feels a hand on its head, and how good that is. */
export class Stroking {
  /** 0 is nothing, and at 1 its eyes are closed. */
  bliss = 0;
  private felt = 0;
  private imagined = 0;
  private hasNoticed = false;
  private sinceRemark = Infinity;

  /** `enjoyed` is called once the hand has gone again. */
  constructor(private readonly enjoyed: () => void) {}

  /** The hand went on by this much, as a share of the height of the screen. */
  feel(distance: number): void {
    this.felt = clamp(this.felt + distance / FAR_ENOUGH);
  }

  /** For whoever asks with words, or has no hand free. */
  imagine(): void {
    this.imagined = IMAGINED_SECONDS;
  }

  update(dt: number): void {
    this.sinceRemark += dt;
    this.imagined = Math.max(0, this.imagined - dt);
    this.felt = Math.max(0, this.felt - WEARS_OFF * dt);
    this.bliss = damp(this.bliss, this.imagined > 0 ? 1 : smoothstep(PASSING_BY, MEANT, this.felt), PACE, dt);
    if (this.bliss < 1e-3) this.bliss = 0;
    this.notice();
  }

  private notice(): void {
    if (this.felt > NOTICED && this.bliss > NOTICED) this.hasNoticed = true;
    if (!this.hasNoticed || this.bliss > OVER) return;
    this.hasNoticed = false;
    if (this.sinceRemark < SAID_ENOUGH) return;
    this.sinceRemark = 0;
    this.enjoyed();
  }
}
