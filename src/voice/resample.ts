import { TAU } from '../shared/math';

/** Share of the new top frequency that is kept, leaving the filter room to work. */
const KEEP = 0.8;

/** Changes the sample rate of a stream of sound, piece by piece and without seams. */
export class Resampler {
  private readonly step: number;
  /** 1 lets everything through, which is right when no detail is being lost. */
  private readonly smoothing: number;
  private readonly stages = new Float64Array(4);
  /** The last four samples, oldest first. */
  private a = 0;
  private b = 0;
  private c = 0;
  private d = 0;
  /** Where the next output sample lies, counted from the start of the coming piece. */
  private next = 0;

  constructor(from: number, to: number) {
    this.step = from / to;
    this.smoothing = to < from ? 1 - Math.exp((-TAU * (to / 2) * KEEP) / from) : 1;
  }

  process(sound: Float32Array): Float32Array {
    const out = new Float32Array(Math.max(0, Math.ceil((sound.length - this.next) / this.step) + 1));
    let made = 0;
    for (let i = 0; i < sound.length; i++) {
      this.remember(this.filter(sound[i]));
      for (; this.next <= i; this.next += this.step) out[made++] = this.between(this.next - (i - 1));
    }
    this.next -= sound.length;
    return out.slice(0, made);
  }

  private remember(v: number): void {
    this.a = this.b;
    this.b = this.c;
    this.c = this.d;
    this.d = v;
  }

  private filter(v: number): number {
    const { stages, smoothing } = this;
    let x = v;
    for (let k = 0; k < stages.length; k++) x = stages[k] += (x - stages[k]) * smoothing;
    return x;
  }

  /** A smooth curve through the last four samples, read between the middle two. */
  private between(t: number): number {
    const { a, b, c, d } = this;
    return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  }
}
