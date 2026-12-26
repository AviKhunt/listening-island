import type { Helper } from '../shared/helper';
import { Listener, type Phrase } from './listener';
import { HEARING_RATE, openMicrophone, type Microphone } from './microphone';

export interface EarEvents {
  /** Somebody said something, and these are the words. */
  heard(text: string): void;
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

  constructor(private readonly helper: Helper<Float32Array, string>, private readonly events: EarEvents) {}

  get open(): boolean {
    return this.microphone !== null;
  }

  get level(): number {
    return this.open && !this.covered ? this.listener.level : 0;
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
    if (this.covered) {
      this.listener.reset();
      this.tell(false);
      return;
    }
    const phrase = this.listener.push(piece);
    this.tell(this.listener.hearing);
    if (phrase) void this.understand(phrase);
  }

  private tell(hearing: boolean): void {
    if (hearing === this.wasHearing) return;
    this.wasHearing = hearing;
    this.events.hearing(hearing);
  }

  private async understand({ sound, voiced }: Phrase): Promise<void> {
    if (this.helper.state !== 'ready') {
      this.events.sound();
      return;
    }
    try {
      for await (const text of this.helper.ask(sound, { transfer: [sound.buffer as ArrayBuffer] })) {
        if (!wasNothing(text, voiced)) this.events.heard(text);
      }
    } catch (error) {
      console.warn('That could not be understood.', error);
    }
  }
}
