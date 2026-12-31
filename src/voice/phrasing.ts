const FRAME_SECONDS = 0.01;
/** This much quieter than the loudest moment so far is between two words, or at least between two sounds. */
const HUSHED = 0.12;
/** Quieter than anything that is ever said. */
const SILENCE = 0.002;
/** Frames in a row that have to be quiet. */
const LONG_ENOUGH = 2;
/** Quiet for this long is a gap between two words. Shorter may also be the closed lips or tongue in the middle of one. */
const A_GAP = 8;

function join(pieces: readonly Float32Array[]): Float32Array {
  const whole = new Float32Array(pieces.reduce((n, p) => n + p.length, 0));
  pieces.reduce((at, p) => (whole.set(p, at), at + p.length), 0);
  return whole;
}

function loudness(sound: Float32Array): number {
  let sum = 0;
  for (const v of sound) sum += v * v;
  return Math.sqrt(sum / Math.max(1, sound.length));
}

/** Speech that has been made but not played yet, and where in it there is room for a pause. */
export class Phrasing {
  private readonly frame: number;
  private held: Float32Array = new Float32Array();
  /** How much of what is held has been listened through. */
  private checked = 0;
  /** Where the last quiet moment is, counted in samples from the start of what is held. */
  private pause = 0;
  /** Where the last one is that was long enough to be sure of. */
  private gap = 0;
  private quiet = 0;
  /** Whether a word was heard since something was taken. The silence before it is no place to stop. */
  private begun = false;
  private loudest = 0;

  constructor(private readonly rate: number) {
    this.frame = Math.round(rate * FRAME_SECONDS);
  }

  /** Seconds of it. */
  get seconds(): number {
    return this.held.length / this.rate;
  }

  add(sound: Float32Array): void {
    this.held = join([this.held, sound]);
    this.listenOn();
  }

  /** Everything there is, even if it stops in the middle of a word. */
  takeAll(): Float32Array {
    return this.take(this.held.length);
  }

  /** Everything up to the last quiet moment, so that a pause after it cuts no word in two. */
  takeWords(): Float32Array {
    return this.take(this.pause);
  }

  /** Everything up to the last gap between two words. Nothing if there was none, although there may be shorter silences. */
  takeUpToGap(): Float32Array {
    return this.take(this.gap);
  }

  private listenOn(): void {
    for (; this.checked + this.frame <= this.held.length; this.checked += this.frame) this.listen(this.held.subarray(this.checked, this.checked + this.frame));
  }

  private listen(frame: Float32Array): void {
    const level = loudness(frame);
    this.loudest = Math.max(this.loudest, level);
    const isQuiet = level <= Math.max(SILENCE, this.loudest * HUSHED);
    this.quiet = isQuiet ? this.quiet + 1 : 0;
    this.begun ||= !isQuiet;
    // In the middle of the quiet frames, as far as possible from either word.
    const middle = this.checked + this.frame - Math.floor((this.quiet * this.frame) / 2);
    if (this.begun && this.quiet >= LONG_ENOUGH) this.pause = middle;
    if (this.begun && this.quiet >= A_GAP) this.gap = middle;
  }

  private take(count: number): Float32Array {
    if (count === 0) return new Float32Array();
    const taken = this.held.slice(0, count);
    this.held = this.held.slice(count);
    // What is left begins somewhere else now, so it is listened through again.
    this.checked = this.pause = this.gap = this.quiet = 0;
    this.begun = false;
    this.listenOn();
    return taken;
  }
}
