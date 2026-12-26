import type { Vector3 } from 'three';
import type { Room } from '../audio/room';
import { breathe } from '../shared/breathe';
import { clamp, lerp } from '../shared/math';
import { Deepen } from './deepen';
import { MURMUR_RATE, syllablesIn } from './murmur';
import { Resampler } from './resample';
import { Runway } from './runway';

/** Something that can turn a sentence into sound, a piece at a time. */
export type VoiceSource = (sentence: string) => AsyncIterable<Float32Array>;

/** Slower is also deeper, exactly as with a slowed-down tape. */
export const PACE = 0.84;
/** Seconds a syllable takes before it is slowed down. */
const SYLLABLE_SECONDS = 0.26;
/** Seconds a syllable lasts by the time it is heard. */
export const SPOKEN_SYLLABLE = SYLLABLE_SECONDS / PACE;
/** Keeps later pieces from being scheduled in the past. */
const HEAD_START = 0.02;
/** Milliseconds between looks at a clock that is standing still. */
const RECHECK_MS = 100;
/** The sound system's clock moves in small steps, and this much early is on time. */
const ON_TIME = 0.03;
/** Loud enough to stand over the music and the weather. */
const LOUDNESS = 2;
const PIECE_SECONDS = 0.24;
/** Samples to work through before the picture gets its turn. */
const AT_ONCE = Math.ceil(PIECE_SECONDS * MURMUR_RATE);
const BREATH_SECONDS = 0.3;
const ECHO = 0.26;
const JAW_GAIN = 5.5;

interface Utterance {
  /** 1 plays it as it was made; less is slower and deeper. */
  readonly pace: number;
  readonly turn: number;
  /** Roughly how many seconds of sound will be made. */
  readonly expected: number;
  readonly onStart: () => void;
}

/** Mossback's throat: takes thin, ordinary speech and makes it come from something the size of an island. */
export class Speaker {
  /** Loudness right now, 0..1, for the jaw. */
  level = 0;
  private readonly input: GainNode;
  private readonly meter: AnalyserNode;
  private readonly samples: Float32Array<ArrayBuffer>;
  private readonly panner: PannerNode;
  private readonly sounding = new Set<AudioBufferSourceNode>();
  private readonly runway = new Runway();
  private cursor = 0;
  private turn = 0;

  constructor(private readonly room: Room) {
    const { context } = room;
    this.input = new GainNode(context, { gain: 1 });
    this.meter = new AnalyserNode(context, { fftSize: 1024 });
    this.samples = new Float32Array(this.meter.fftSize);
    this.panner = new PannerNode(context, { panningModel: 'equalpower', distanceModel: 'inverse', refDistance: 42, rolloffFactor: 0.35 });
    const chest = new BiquadFilterNode(context, { type: 'lowshelf', frequency: 150, gain: 5 });
    const nose = new BiquadFilterNode(context, { type: 'peaking', frequency: 2800, Q: 0.8, gain: -2 });
    const air = new BiquadFilterNode(context, { type: 'highshelf', frequency: 7000, gain: -5 });
    this.input.connect(this.meter);
    const strength = new GainNode(context, { gain: LOUDNESS });
    this.input.connect(chest).connect(nose).connect(air).connect(strength).connect(this.panner).connect(room.voice);
    strength.connect(new GainNode(context, { gain: ECHO })).connect(room.echoes.voice);
  }

  /** Follows the shape of your ears as well as the direction, for headsets. */
  set surround(on: boolean) {
    this.panner.panningModel = on ? 'HRTF' : 'equalpower';
  }

  get speaking(): boolean {
    return this.sounding.size > 0;
  }

  /** Speaks each sentence as soon as it is known. Resolves with everything that was heard, once it is quiet again. */
  async say(sentences: AsyncIterable<string>, source: VoiceSource, onSentence: (text: string) => void): Promise<string> {
    const turn = this.begin();
    const heard: string[] = [];
    try {
      for await (const sentence of sentences) {
        if (turn !== this.turn) break;
        const onStart = (): void => {
          heard.push(sentence);
          onSentence(sentence);
        };
        const from = await this.utter(source(sentence), { pace: PACE, turn, expected: syllablesIn(sentence) * SYLLABLE_SECONDS, onStart });
        if (from !== null && turn === this.turn) this.cursor += BREATH_SECONDS;
      }
      await this.quiet(turn);
    } finally {
      if (turn === this.turn) this.room.speaking(false);
    }
    return heard.join(' ');
  }

  /** Plays something at its own pitch, such as a song. */
  async sing(sound: Float32Array): Promise<void> {
    const turn = this.begin();
    const whole = async function* (): AsyncGenerator<Float32Array> {
      yield sound;
    };
    await this.utter(whole(), { pace: 1, turn, expected: 0, onStart: () => undefined });
    await this.quiet(turn);
    if (turn === this.turn) this.room.speaking(false);
  }

  /** Stops at once, politely. */
  hush(): void {
    this.turn++;
    const { context } = this.room;
    this.input.gain.setTargetAtTime(0, context.currentTime, 0.04);
    this.sounding.forEach((s) => s.stop(context.currentTime + 0.2));
    this.cursor = 0;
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

  private begin(): number {
    const { context } = this.room;
    if (this.speaking) this.hush();
    this.input.gain.cancelScheduledValues(context.currentTime);
    this.input.gain.setTargetAtTime(1, context.currentTime + 0.05, 0.01);
    this.cursor = 0;
    this.room.speaking(true);
    return ++this.turn;
  }

  private async utter(sound: AsyncIterable<Float32Array>, { pace, turn, expected, onStart }: Utterance): Promise<number | null> {
    const { context } = this.room;
    this.runway.begin();
    const deepen = new Deepen(MURMUR_RATE);
    const stretch = new Resampler(MURMUR_RATE * pace, context.sampleRate);
    let started: number | null = null;
    let waiting: Float32Array[] = [];
    let waitingSeconds = 0;
    const flush = (): void => {
      if (waiting.length === 0) return;
      if (started === null) this.cursor = Math.max(this.cursor, context.currentTime + this.runway.hold(expected, pace));
      const at = this.queue(waiting);
      waiting = [];
      waitingSeconds = 0;
      if (started !== null) return;
      started = at;
      this.whenHeard(at, turn, onStart);
    };
    for await (const piece of sound) {
      this.runway.arrived(piece.length / MURMUR_RATE, performance.now() / 1000);
      // A voice comes in small pieces, but a song comes whole.
      for (let from = 0; from < piece.length; from += AT_ONCE) {
        if (from > 0) await breathe();
        if (turn !== this.turn) return started;
        const part = piece.subarray(from, from + AT_ONCE);
        waiting.push(stretch.process(deepen.process(part)));
        waitingSeconds += part.length / MURMUR_RATE;
        if (waitingSeconds >= PIECE_SECONDS) flush();
      }
    }
    if (turn === this.turn) flush();
    return started;
  }

  /** A hidden tab holds the sound back, so the time is checked again before anything is shown. */
  private whenHeard(at: number, turn: number, then: () => void): void {
    const early = at - this.room.context.currentTime;
    if (turn !== this.turn) return;
    if (early <= ON_TIME) then();
    else setTimeout(() => this.whenHeard(at, turn, then), Math.min(early * 1000, RECHECK_MS));
  }

  /** Places sound straight after whatever is already waiting to be heard. */
  private queue(pieces: readonly Float32Array[]): number {
    const { context } = this.room;
    const length = pieces.reduce((n, p) => n + p.length, 0);
    const joined = new Float32Array(length);
    pieces.reduce((at, p) => (joined.set(p, at), at + p.length), 0);
    const source = new AudioBufferSourceNode(context, { buffer: this.room.draw([joined]) });
    source.connect(this.input);
    const at = Math.max(this.cursor, context.currentTime + HEAD_START);
    source.start(at);
    this.cursor = at + length / context.sampleRate;
    this.sounding.add(source);
    source.onended = () => this.sounding.delete(source);
    return at;
  }

  private async quiet(turn: number): Promise<void> {
    while (turn === this.turn && this.sounding.size > 0) await new Promise((resolve) => setTimeout(resolve, 60));
  }
}
