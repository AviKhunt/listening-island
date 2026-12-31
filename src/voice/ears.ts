import type { Helper } from '../shared/helper';
import { Listener, type Phrase } from './listener';
import { HEARING_RATE, openMicrophone, type Microphone } from './microphone';

/** When something was heard, in seconds that the microphone has been open for. */
export interface Span {
  readonly from: number;
  readonly to: number;
}

export interface EarEvents {
  /** Somebody said something, and these are the words. */
  heard(text: string, spoken: Span): void;
  /** Somebody made a sound that cannot be understood yet, because the hearing model has not arrived. */
  sound(): void;
  /** Whether somebody is talking right now. */
  hearing(now: boolean): void;
  /** The microphone was unplugged, or taken away. */
  lost(): void;
}

/** What small models tend to write down when they hear a door or a breath. */
const NOTHING_SAID = /^(?:you|the|uh+|um+|hm+|mm+|ah+|oh|bye|\.|thank you)?[.!?\s]*$/i;
const SHORT_SOUND_SECONDS = 0.45;

/** `voiced` is how many seconds of it were sound rather than silence. */
export const wasNothing = (text: string, voiced: number): boolean => !/[\p{L}\d]/u.test(text) || (voiced < SHORT_SOUND_SECONDS && NOTHING_SAID.test(text));

/** Listens, decides when a phrase is finished, and writes it down. */
export class Ears {
  /** Set while Mossback is speaking, so that it does not answer itself. */
  covered = false;
  private microphone: Microphone | null = null;
  private opening: Promise<void> | null = null;
  private wanted = false;
  private readonly listener = new Listener(HEARING_RATE);
  private wasHearing = false;
  /** Counts the sound that came in, because the page may be late to look at it. */
  private clock = 0;
  /** What was heard and is still being written down. */
  private writing: ReadonlySet<Promise<void>> = new Set();

  constructor(private readonly helper: Helper<Float32Array, string>, private readonly events: EarEvents) {}

  get open(): boolean {
    return this.microphone !== null;
  }

  /** Seconds that the microphone has been open for, as in every `Span`. */
  get now(): number {
    return this.clock;
  }

  get level(): number {
    return this.open && !this.covered ? this.listener.level : 0;
  }

  /** Set while somebody gives a speech, which is not over after every sentence. */
  set speech(on: boolean) {
    this.listener.isSpeech = on;
  }

  /** Stops waiting for a pause, and settles once everything that was said so far has been passed on. */
  async settled(): Promise<void> {
    const phrase = this.listener.end();
    if (phrase) this.write(phrase);
    await Promise.all(this.writing);
  }

  /** However often this is asked, only one microphone is opened. */
  start(context: AudioContext): Promise<void> {
    this.wanted = true;
    if (this.microphone) return Promise.resolve();
    this.opening ??= this.openUp(context).finally(() => (this.opening = null));
    return this.opening;
  }

  stop(): void {
    this.wanted = false;
    this.microphone?.close();
    this.microphone = null;
    // Somebody in the middle of a speech may only mean that it is over.
    const lastWords = this.listener.isSpeech ? this.listener.end() : null;
    if (lastWords) this.write(lastWords);
    this.listener.reset();
    this.tell(false);
  }

  /** Browsers may take minutes to ask for permission, and by then nobody may want it any more. */
  private async openUp(context: AudioContext): Promise<void> {
    const microphone = await openMicrophone(context, (piece) => this.take(piece), () => this.unplugged());
    if (this.wanted) this.microphone = microphone;
    else microphone.close();
  }

  private unplugged(): void {
    this.stop();
    this.events.lost();
  }

  private take(piece: Float32Array): void {
    this.clock += piece.length / HEARING_RATE;
    if (this.covered) {
      this.listener.reset();
      this.tell(false);
      return;
    }
    const phrase = this.listener.push(piece);
    this.tell(this.listener.hearing);
    if (phrase) this.write(phrase);
  }

  private write(phrase: Phrase): void {
    const to = this.clock - phrase.silent;
    const writing: Promise<void> = this.understand(phrase, { from: to - phrase.spoken, to }).finally(() => {
      this.writing = new Set([...this.writing].filter((other) => other !== writing));
    });
    this.writing = new Set([...this.writing, writing]);
  }

  private tell(hearing: boolean): void {
    if (hearing === this.wasHearing) return;
    this.wasHearing = hearing;
    this.events.hearing(hearing);
  }

  private async understand({ sound, voiced }: Phrase, spoken: Span): Promise<void> {
    if (this.helper.state !== 'ready') {
      this.events.sound();
      return;
    }
    try {
      for await (const text of this.helper.ask(sound, { transfer: [sound.buffer as ArrayBuffer] })) {
        if (!wasNothing(text, voiced)) this.events.heard(text, spoken);
      }
    } catch (error) {
      console.warn('That could not be understood.', error);
    }
  }
}
