import { lerp } from '../shared/math';

const SPEECH_OVER_NOISE = 3;
const QUIETEST_SPEECH = 0.011;
const NOISE_WINDOW_SECONDS = 2.5;
const LEAD_SECONDS = 0.3;
const PAUSE_SECONDS = 0.75;
/** In a speech nobody waits for an answer, so after a few sentences any breath is a good place to begin a new phrase. */
const [WELL_UNDER_WAY, A_BREATH] = [7, 0.25];
const SHORTEST_SECONDS = 0.25;
const LONGEST_SECONDS = 14;

function loudness(frame: Float32Array): number {
  let sum = 0;
  for (const v of frame) sum += v * v;
  return Math.sqrt(sum / Math.max(1, frame.length));
}

function join(frames: readonly Float32Array[]): Float32Array {
  const whole = new Float32Array(frames.reduce((n, f) => n + f.length, 0));
  let at = 0;
  for (const f of frames) {
    whole.set(f, at);
    at += f.length;
  }
  return whole;
}

/** Something somebody said, with the moment before it and the pause after it. */
export interface Phrase {
  readonly sound: Float32Array;
  /** Seconds of actual speech in it, without the silence around it. */
  readonly voiced: number;
  /** Seconds from its first sound to its last. */
  readonly spoken: number;
  /** Seconds of silence after it. */
  readonly silent: number;
}

/**
 * Decides when someone is talking. Room noise is steady and speech is not, so the quietest moment
 * of the last few seconds is a good guess at the noise, even in the middle of a sentence.
 */
export class Listener {
  /** How loud it is now, 0..1, for the microphone button. */
  level = 0;
  /** Somebody is giving a speech, and will not stop after every sentence. */
  isSpeech = false;
  private recent: { readonly level: number; readonly seconds: number }[] = [];
  private before: Float32Array[] = [];
  private phrase: Float32Array[] = [];
  private voiced = 0;
  private silent = 0;
  private length = 0;

  constructor(private readonly rate: number) {}

  /** Someone is in the middle of saying something. */
  get hearing(): boolean {
    return this.voiced > SHORTEST_SECONDS / 2;
  }

  /** Takes a short piece of sound. Returns a whole phrase when one has just ended. */
  push(frame: Float32Array): Phrase | null {
    const seconds = frame.length / this.rate;
    const level = loudness(frame);
    this.level = lerp(this.level, Math.min(1, level * 5), 0.4);
    const loud = level > Math.max(QUIETEST_SPEECH, this.noise(level, seconds) * SPEECH_OVER_NOISE);

    if (this.phrase.length === 0 && !loud) {
      this.remember(frame);
      return null;
    }
    if (this.phrase.length === 0) this.phrase = [...this.before];
    this.phrase.push(frame);
    this.length += seconds;
    this.voiced += loud ? seconds : 0;
    this.silent = loud ? 0 : this.silent + seconds;
    const pause = this.isSpeech && this.length >= WELL_UNDER_WAY ? A_BREATH : PAUSE_SECONDS;
    return this.silent >= pause || this.length >= LONGEST_SECONDS ? this.end() : null;
  }

  /** Forgets anything half-heard, for example when Mossback starts to speak. */
  reset(): void {
    this.phrase = [];
    this.before = [];
    this.voiced = this.silent = this.length = 0;
  }

  /** Whatever was heard so far, even if nobody has paused yet. */
  end(): Phrase | null {
    const { voiced, silent } = this;
    const phrase = voiced >= SHORTEST_SECONDS ? { sound: join(this.phrase), voiced, silent, spoken: this.length - silent } : null;
    this.reset();
    return phrase;
  }

  private remember(frame: Float32Array): void {
    this.before.push(frame);
    const most = Math.ceil((LEAD_SECONDS * this.rate) / Math.max(1, frame.length));
    if (this.before.length > most) this.before.shift();
  }

  private noise(level: number, seconds: number): number {
    this.recent.push({ level, seconds });
    let span = this.recent.reduce((n, r) => n + r.seconds, 0);
    while (span > NOISE_WINDOW_SECONDS && this.recent.length > 1) span -= this.recent.shift()?.seconds ?? 0;
    // Until there is enough to go on, assume a quiet room.
    return span < NOISE_WINDOW_SECONDS * 0.9 ? 0 : Math.min(...this.recent.map((r) => r.level));
  }
}
