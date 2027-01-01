import type { Vector3 } from 'three';
import type { Room } from '../audio/room';
import { breathe } from '../shared/breathe';
import { clamp, lerp } from '../shared/math';
import { Deepen } from './deepen';
import { MURMUR_RATE, syllablesIn } from './murmur';
import { Phrasing } from './phrasing';
import { Resampler } from './resample';
import { Runway } from './runway';

/** Something that can turn a sentence into sound, a piece at a time. */
export type VoiceSource = (sentence: string) => AsyncIterable<Float32Array>;

/** Slower is also deeper, exactly as with a slowed-down tape. */
export const PACE = 0.97;
/** Seconds a syllable takes before it is slowed down. */
const SYLLABLE_SECONDS = 0.295;
/** Measured on sixty sentences: every one takes a moment by itself, and a little more for each syllable. */
const [ANY_SENTENCE, EACH_SYLLABLE] = [1.1, 0.208];
const secondsOf = (sentence: string): number => ANY_SENTENCE + syllablesIn(sentence) * EACH_SYLLABLE;
/** Seconds a syllable lasts by the time it is heard. */
export const SPOKEN_SYLLABLE = SYLLABLE_SECONDS / PACE;
/** Keeps later pieces from being scheduled in the past, even when the sound system works in large steps. */
const HEAD_START = 0.05;
/** Milliseconds between looks at a clock that is standing still. */
const RECHECK_MS = 100;
/** The sound system's clock moves in small steps, and this much early is on time. */
const ON_TIME = 0.03;
/** Loud enough to stand over the music and the weather. */
const LOUDNESS = 2.8;
/** Consonants lie around this pitch. They are what tells one word from another, and small speakers swallow them first. */
const CONSONANTS = { type: 'peaking', frequency: 3000, Q: 0.7, gain: 4 } as const;
/** Nothing below this belongs to a voice. */
const RUMBLE = { type: 'highpass', frequency: 60, Q: 0.7 } as const;
/** Brings the ends of words, which it swallows, closer to the loud beginnings. */
const EVENLY = { threshold: -30, knee: 12, ratio: 3, attack: 0.005, release: 0.12 } as const;
/** Samples to work through before the picture gets its turn. */
const AT_ONCE = Math.ceil(0.24 * MURMUR_RATE);
/** With less than this left to listen to, a word is begun although its end has not been made yet. Longer than the page is ever too busy to look. */
const NEARLY_OUT = 0.4;
/** After waiting this long for a slow computer, it says whatever words there are, with pauses in between. */
const LONGEST_WAIT = 6;
const BREATH_SECONDS = 0.3;
/** Enough to hear how large the place is. What comes back is dull, so that it does not cover the next word. */
const ECHO = 0.12;
const ECHO_CUTOFF = 2500;
const JAW_GAIN = 5.5;

interface Utterance {
  /** 1 plays it as it was made; less is slower and deeper. */
  readonly pace: number;
  readonly turn: number;
  /** Roughly how many seconds of sound will be made. */
  readonly expected: number;
  readonly onStart: () => void;
}

/** An utterance on its way from being made to being heard. */
interface Delivery {
  readonly phrasing: Phrasing;
  /** When its first words are heard. */
  started: number | null;
  /** Since when it has been silent, waiting for enough to go on with. Null while it can be heard. */
  waiting: number | null;
  /** The last word that will be heard has only begun. The rest of it is wanted as soon as there is any. */
  isMidWord: boolean;
}

/** Mossback's throat: makes speech come from something the size of an island, and keeps every word of it clear. */
export class Speaker {
  /** Loudness right now, 0..1, for the jaw. */
  level = 0;
  private readonly input: GainNode;
  private readonly meter: AnalyserNode;
  private readonly samples: Float32Array<ArrayBuffer>;
  private readonly panner: PannerNode;
  private readonly even: DynamicsCompressorNode;
  private readonly sounding = new Set<AudioBufferSourceNode>();
  private readonly runway = new Runway();
  private cursor = 0;
  private turn = 0;
  /** From the first sound until the last, with every pause in between. */
  private holdingForth = false;

  constructor(private readonly room: Room) {
    const { context } = room;
    this.input = new GainNode(context, { gain: 1 });
    this.meter = new AnalyserNode(context, { fftSize: 1024 });
    this.samples = new Float32Array(this.meter.fftSize);
    this.panner = new PannerNode(context, { panningModel: 'equalpower', distanceModel: 'inverse', refDistance: 42, rolloffFactor: 0.35 });
    this.input.connect(this.meter);
    const strength = new GainNode(context, { gain: LOUDNESS });
    const [cleared, clear] = [new BiquadFilterNode(context, RUMBLE), new BiquadFilterNode(context, CONSONANTS)];
    this.even = new DynamicsCompressorNode(context, EVENLY);
    this.input.connect(cleared).connect(clear).connect(this.even).connect(strength).connect(this.panner).connect(room.voice);
    const dull = new BiquadFilterNode(context, { type: 'lowpass', frequency: ECHO_CUTOFF });
    strength.connect(new GainNode(context, { gain: ECHO })).connect(dull).connect(room.echoes.voice);
  }

  /** Follows the shape of your ears as well as the direction, for headsets. */
  set surround(on: boolean) {
    this.panner.panningModel = on ? 'HRTF' : 'equalpower';
  }

  /** Pauses for breath, or for a slow computer, are part of it. */
  get speaking(): boolean {
    return this.holdingForth || this.sounding.size > 0;
  }

  /** Speaks each sentence as soon as it is known. Resolves with everything that was heard, once it is quiet again. */
  async say(sentences: AsyncIterable<string>, source: VoiceSource, onSentence: (text: string) => void): Promise<string> {
    const turn = this.begin('speech');
    const heard: string[] = [];
    try {
      for await (const sentence of sentences) {
        if (turn !== this.turn) break;
        const onStart = (): void => {
          heard.push(sentence);
          onSentence(sentence);
        };
        const from = await this.utter(source(sentence), { pace: PACE, turn, expected: secondsOf(sentence), onStart });
        if (from !== null && turn === this.turn) this.cursor += BREATH_SECONDS;
      }
      await this.quiet(turn);
    } finally {
      this.finish(turn);
    }
    return heard.join(' ');
  }

  /** Plays something at its own pitch, such as a song. */
  async sing(sound: Float32Array): Promise<void> {
    const turn = this.begin('song');
    const whole = async function* (): AsyncGenerator<Float32Array> {
      yield sound;
    };
    try {
      await this.utter(whole(), { pace: 1, turn, expected: 0, onStart: () => undefined });
      await this.quiet(turn);
    } finally {
      this.finish(turn);
    }
  }

  /** Stops at once, politely. */
  hush(): void {
    this.turn++;
    const { context } = this.room;
    this.input.gain.setTargetAtTime(0, context.currentTime, 0.04);
    this.sounding.forEach((s) => s.stop(context.currentTime + 0.2));
    this.cursor = 0;
    this.holdingForth = false;
    this.room.speaking(false);
  }

  /** Call every frame, with the place the voice comes from. */
  update(dt: number, mouth: Vector3): void {
    const { panner, room } = this;
    room.ease(panner.positionX, mouth.x, 0.05);
    room.ease(panner.positionY, mouth.y, 0.05);
    room.ease(panner.positionZ, mouth.z, 0.05);
    this.meter.getFloatTimeDomainData(this.samples);
    const power = this.samples.reduce((sum, v) => sum + v * v, 0) / this.samples.length;
    const loud = this.speaking ? clamp(Math.sqrt(power) * JAW_GAIN) : 0;
    this.level = lerp(this.level, loud, 1 - Math.exp(-dt * (loud > this.level ? 26 : 11)));
  }

  private begin(what: 'speech' | 'song'): number {
    const { context } = this.room;
    if (this.speaking) this.hush();
    this.input.gain.cancelScheduledValues(context.currentTime);
    this.input.gain.setTargetAtTime(1, context.currentTime + 0.05, 0.01);
    this.cursor = 0;
    // A song is meant to swell and to fade.
    this.even.ratio.setValueAtTime(what === 'song' ? 1 : EVENLY.ratio, context.currentTime);
    this.room.speaking(true, what);
    return ++this.turn;
  }

  private finish(turn: number): void {
    if (turn !== this.turn) return;
    this.holdingForth = false;
    this.room.speaking(false);
  }

  /** Resolves with when it was first heard, or null if it never was. */
  private async utter(sound: AsyncIterable<Float32Array>, utterance: Utterance): Promise<number | null> {
    const { context } = this.room;
    const { pace, turn } = utterance;
    this.runway.begin();
    const deepen = new Deepen(MURMUR_RATE);
    const stretch = new Resampler(MURMUR_RATE * pace, context.sampleRate);
    const delivery: Delivery = { phrasing: new Phrasing(context.sampleRate), started: null, waiting: Math.max(context.currentTime, this.cursor), isMidWord: false };
    for await (const piece of sound) {
      // The worker may still send a piece of a thought that was interrupted.
      if (turn !== this.turn) return delivery.started;
      this.runway.arrived(piece.length / MURMUR_RATE, performance.now() / 1000);
      // A voice comes in small pieces, but a song comes whole.
      for (let from = 0; from < piece.length; from += AT_ONCE) {
        if (from > 0) await breathe();
        if (turn !== this.turn) return delivery.started;
        delivery.phrasing.add(stretch.process(deepen.process(piece.subarray(from, from + AT_ONCE))));
        this.go(delivery, utterance, Math.max(0, piece.length - from - AT_ONCE) / MURMUR_RATE / pace);
      }
    }
    if (turn === this.turn) this.play(delivery.phrasing.takeAll(), delivery, utterance);
    return delivery.started;
  }

  /**
   * Plays what can be played now, whole words first. A word that has only begun follows if the computer is quick
   * enough to finish it in time. After a silence it waits until there is enough to go on with. A slow computer will
   * have to pause again, so it stops where a pause belongs.
   * `coming` is how many seconds have been made but not worked through yet.
   */
  private go(delivery: Delivery, utterance: Utterance, coming: number): void {
    const { phrasing } = delivery;
    const { currentTime } = this.room.context;
    const queued = Math.max(0, this.cursor - currentTime);
    const safe = this.runway.lasts(utterance.expected, utterance.pace, queued + phrasing.seconds + coming);
    if (queued <= HEAD_START) delivery.waiting ??= currentTime;
    const waited = delivery.waiting === null ? 0 : currentTime - delivery.waiting;
    if (!safe && delivery.waiting !== null && waited < LONGEST_WAIT) return;
    const isNearlyOut = (): boolean => this.cursor - currentTime < NEARLY_OUT;
    this.play(phrasing.takeUpToGap(), delivery, utterance);
    if (delivery.isMidWord || (isNearlyOut() && (safe || waited >= LONGEST_WAIT))) this.play(phrasing.takeWords(), delivery, utterance);
    if (!isNearlyOut() || !safe) return;
    this.play(phrasing.takeAll(), delivery, utterance);
    delivery.isMidWord = true;
  }

  private play(sound: Float32Array, delivery: Delivery, { turn, onStart }: Utterance): void {
    if (sound.length === 0) return;
    const at = this.queue(sound);
    this.holdingForth = true;
    delivery.waiting = null;
    delivery.isMidWord = false;
    if (delivery.started !== null) return;
    delivery.started = at;
    this.whenHeard(at, turn, onStart);
  }

  /** A hidden tab holds the sound back, so the time is checked again before anything is shown. */
  private whenHeard(at: number, turn: number, then: () => void): void {
    const early = at - this.room.context.currentTime;
    if (turn !== this.turn) return;
    if (early <= ON_TIME) then();
    else setTimeout(() => this.whenHeard(at, turn, then), Math.min(early * 1000, RECHECK_MS));
  }

  /** Places sound straight after whatever is already waiting to be heard. */
  private queue(sound: Float32Array): number {
    const { context } = this.room;
    const source = new AudioBufferSourceNode(context, { buffer: this.room.draw([sound]) });
    source.connect(this.input);
    const at = Math.max(this.cursor, context.currentTime + HEAD_START);
    source.start(at);
    this.cursor = at + sound.length / context.sampleRate;
    this.sounding.add(source);
    source.onended = () => this.sounding.delete(source);
    return at;
  }

  private async quiet(turn: number): Promise<void> {
    while (turn === this.turn && this.sounding.size > 0) await new Promise((resolve) => setTimeout(resolve, 60));
  }
}
