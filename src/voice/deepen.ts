import { TAU } from '../shared/math';

/** How long each read head plays before it has to catch up with the sound again. */
const LIFE_SECONDS = 0.15;
/** The lower layer plays at half speed, which is one octave down. */
const RATIO = 0.5;
/** One wave of the deepest voice there is. A head may shift by this much to land in step. */
const LONGEST_WAVE_SECONDS = 1 / 70;
const COMPARED_SECONDS = 0.012;
/** Every third sample is plenty for comparing two waves. */
const STRIDE = 3;
/** Felt more than heard. Any louder, and it blurs the words. */
const UNDERTONE = 0.3;
const VOICE = 0.95;
/** Only the lowest part of the undertone is kept, well below the sounds that tell words apart. */
const UNDERTONE_CUTOFF = 300;

interface Head {
  /** How far behind the newest sample it reads. */
  delay: number;
  age: number;
}

/**
 * Adds a second voice one octave below the first. Two read heads fall behind the sound at half
 * speed and take turns. When one jumps forward it looks for the place where the wave matches what
 * the other is playing, or the two would cancel each other out.
 */
export class Deepen {
  private readonly life: number;
  private readonly search: number;
  private readonly compared: number;
  private readonly memory: Float32Array;
  private readonly smoothing: number;
  private readonly heads: readonly [Head, Head];
  private at = 0;
  private low = 0;
  private lower = 0;

  constructor(rate: number) {
    this.life = Math.floor(rate * LIFE_SECONDS);
    this.search = Math.floor(rate * LONGEST_WAVE_SECONDS);
    this.compared = Math.floor(rate * COMPARED_SECONDS);
    this.memory = new Float32Array(Math.ceil(this.life * (1 - RATIO)) + this.search + this.compared + 4);
    this.smoothing = 1 - Math.exp((-TAU * UNDERTONE_CUTOFF) / rate);
    this.heads = [{ delay: 1, age: 0 }, { delay: 1 + (this.life / 2) * (1 - RATIO), age: this.life / 2 }];
  }

  process(sound: Float32Array): Float32Array {
    return sound.map((v) => this.next(v));
  }

  private next(v: number): number {
    const { heads, memory } = this;
    memory[this.at] = v;
    const under = this.play(heads[0], heads[1]) + this.play(heads[1], heads[0]);
    this.low += (under - this.low) * this.smoothing;
    this.lower += (this.low - this.lower) * this.smoothing;
    this.at = (this.at + 1) % memory.length;
    return Math.tanh(v * VOICE + this.lower * UNDERTONE);
  }

  private play(head: Head, other: Head): number {
    if (head.age >= this.life) {
      head.delay = this.inStepWith(other);
      head.age = 0;
    }
    const whole = Math.floor(head.delay);
    const part = head.delay - whole;
    const value = this.peek(whole) * (1 - part) + this.peek(whole + 1) * part;
    const gain = Math.sin((Math.PI * head.age) / this.life) ** 2;
    head.delay += 1 - RATIO;
    head.age++;
    return value * gain;
  }

  private inStepWith(other: Head): number {
    const there = Math.round(other.delay);
    let best = { score: -Infinity, delay: 1 };
    for (let delay = 1; delay <= this.search; delay += STRIDE) {
      let [match, energy] = [0, 1e-6];
      for (let k = 0; k < this.compared; k += STRIDE) {
        const v = this.peek(delay + k);
        match += v * this.peek(there + k);
        energy += v * v;
      }
      const score = match / Math.sqrt(energy);
      if (score > best.score) best = { score, delay };
    }
    return best.delay;
  }

  /** No delay is ever longer than the memory. */
  private peek(delay: number): number {
    const at = this.at - delay;
    return this.memory[at < 0 ? at + this.memory.length : at];
  }
}
