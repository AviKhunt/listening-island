import { Vector3 } from 'three';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Room } from '../src/audio/room';
import { breathe } from '../src/shared/breathe';
import { MURMUR_RATE } from '../src/voice/murmur';
import { PACE, Speaker, type VoiceSource } from '../src/voice/speaker';

const RATE = 48000;
/** Milliseconds that real work may take where the tests are run. */
const A_SLOW_MACHINE = 20_000;
const now = (): number => performance.now() / 1000;

/** Everything that was played, and when. */
interface Played {
  readonly at: number;
  readonly seconds: number;
  stopped: number | null;
}

/** A sound system that keeps time but makes no noise. */
function soundSystem() {
  const played: Played[] = [];
  const heard = { loudness: 0 };
  /** Its own clock stands still while the sound is held back. */
  const clock = { stoppedAt: null as number | null, behind: 0 };
  const time = (): number => (clock.stoppedAt ?? now()) - clock.behind;
  const hold = (on: boolean): void => {
    if (on) clock.stoppedAt = now();
    else if (clock.stoppedAt !== null) [clock.behind, clock.stoppedAt] = [clock.behind + now() - clock.stoppedAt, null];
  };
  const whenItIs = (at: number, then: () => void): void => void setTimeout(() => (time() >= at - 1e-3 ? then() : whenItIs(at, then)), Math.max(10, (at - time()) * 1000));
  class Wire {
    readonly gain = { cancelScheduledValues: vi.fn(), setTargetAtTime: vi.fn() };
    readonly positionX = {};
    readonly positionY = {};
    readonly positionZ = {};
    readonly fftSize = 1024;
    panningModel = 'equalpower';
    connect<T>(to: T): T {
      return to;
    }
    getFloatTimeDomainData(into: Float32Array): void {
      into.fill(heard.loudness);
    }
  }
  class Source extends Wire {
    onended: (() => void) | null = null;
    private entry: Played | null = null;
    constructor(_: unknown, private readonly options: { readonly buffer: { readonly seconds: number } }) {
      super();
    }
    start(at: number): void {
      this.entry = { at, seconds: this.options.buffer.seconds, stopped: null };
      played.push(this.entry);
      whenItIs(at + this.entry.seconds, () => this.onended?.());
    }
    stop(at: number): void {
      if (this.entry) this.entry.stopped = at;
      whenItIs(at, () => this.onended?.());
    }
  }
  ['GainNode', 'AnalyserNode', 'PannerNode', 'BiquadFilterNode'].forEach((name) => vi.stubGlobal(name, Wire));
  vi.stubGlobal('AudioBufferSourceNode', Source);
  const speaking = vi.fn();
  const room = {
    context: { sampleRate: RATE, get currentTime() { return time(); } },
    voice: new Wire(),
    echoes: { voice: new Wire() },
    draw: ([sound]: readonly Float32Array[]) => ({ seconds: sound.length / RATE }),
    ease: vi.fn(),
    speaking,
  } as unknown as Room;
  return { speaker: new Speaker(room), played, heard, speaking, hold };
}

/** Half a second of sound for every sentence, in small pieces. */
const HALF = 0.5;
const steady: VoiceSource = async function* () {
  for (let n = 0; n < 5; n++) yield new Float32Array((MURMUR_RATE * HALF) / 5).fill(0.2);
};
async function* saying(...sentences: readonly string[]): AsyncGenerator<string> {
  yield* sentences;
}

describe('speaking', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  test('shows each sentence as it is heard, one after another', async () => {
    const { speaker, played } = soundSystem();
    const shown: { readonly text: string; readonly at: number }[] = [];
    const said = speaker.say(saying('It rained.', 'I waited.'), steady, (text) => shown.push({ text, at: now() }));
    await vi.runAllTimersAsync();
    expect(await said).toBe('It rained. I waited.');
    expect(shown.map((s) => s.text)).toEqual(['It rained.', 'I waited.']);
    expect(shown[1].at - shown[0].at).toBeGreaterThan(HALF / PACE);
    played.slice(1).forEach((p, i) => expect(p.at).toBeGreaterThanOrEqual(played[i].at + played[i].seconds - 1e-6));
  });

  test('words are shown when they are heard, however long a hidden tab holds them back', async () => {
    const { speaker, hold } = soundSystem();
    const shown: string[] = [];
    const said = speaker.say(saying('It rained.', 'I waited.'), steady, (text) => shown.push(text));
    await vi.advanceTimersByTimeAsync(0);
    hold(true);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(shown).toEqual([]);
    hold(false);
    await vi.runAllTimersAsync();
    expect(shown).toEqual(['It rained.', 'I waited.']);
    expect(await said).toBe('It rained. I waited.');
  });

  test('is slower than the voice it is made from, but a song keeps its pitch', async () => {
    const { speaker, played } = soundSystem();
    const total = (): number => played.reduce((sum, p) => sum + p.seconds, 0);
    void speaker.say(saying('Hello.'), steady, () => undefined);
    await vi.runAllTimersAsync();
    expect(total()).toBeCloseTo(HALF / PACE, 2);
    played.length = 0;
    void speaker.sing(new Float32Array(MURMUR_RATE * 2));
    await vi.runAllTimersAsync();
    expect(total()).toBeCloseTo(2, 2);
  });

  test('works through a whole song a little at a time, and leaves none of it out', async () => {
    vi.useRealTimers();
    const { speaker, played } = soundSystem();
    void speaker.sing(new Float32Array(MURMUR_RATE * 6).fill(0.2));
    await breathe();
    expect(played.length, 'pieces ready by the time the next picture is due').toBeLessThan(6);
    await vi.waitFor(() => expect(played.reduce((sum, p) => sum + p.seconds, 0)).toBeCloseTo(6, 2), { timeout: A_SLOW_MACHINE });
    speaker.hush();
  }, A_SLOW_MACHINE * 2);

  test('leaves no gap in a new thought where the old one would have paused for breath', async () => {
    const { speaker, played } = soundSystem();
    /** Has started to speak, and is still making up the rest when it is interrupted. */
    const hesitant: VoiceSource = async function* (sentence) {
      yield* steady(sentence);
      await new Promise((resolve) => setTimeout(resolve, 900));
      yield* steady(sentence);
    };
    void speaker.say(saying('Once, long ago, there'), hesitant, () => undefined);
    await vi.advanceTimersByTimeAsync(700);
    const before = played.length;
    /** Comes piece by piece, about as fast as it is spoken. */
    const live: VoiceSource = async function* (sentence) {
      for (let n = 0; n < 4; n++) {
        yield* steady(sentence);
        await new Promise((resolve) => setTimeout(resolve, HALF * 800));
      }
    };
    void speaker.say(saying('Yes?'), live, () => undefined);
    await vi.runAllTimersAsync();
    const pieces = played.slice(before);
    expect(pieces.length).toBeGreaterThan(2);
    pieces.slice(1).forEach((p, i) => expect(p.at).toBeCloseTo(pieces[i].at + pieces[i].seconds, 3));
  });

  test('stops for a new thought, and does not go back to the old one', async () => {
    const { speaker, played } = soundSystem();
    const shown: string[] = [];
    const first = speaker.say(saying('Once, long ago,', 'there was a sea.'), steady, (text) => shown.push(text));
    await vi.advanceTimersByTimeAsync(400);
    const before = played.length;
    const second = speaker.say(saying('Yes?'), steady, (text) => shown.push(text));
    await vi.runAllTimersAsync();
    expect(await second).toBe('Yes?');
    expect(shown).toEqual(['Once, long ago,', 'Yes?']);
    expect(await first, 'only what was heard').toBe('Once, long ago,');
    played.slice(0, before).forEach((p) => expect(p.stopped).not.toBeNull());
  });

  test('an interrupted thought is not thought to the end', async () => {
    const { speaker } = soundSystem();
    let thought = 0;
    const slowly = async function* (): AsyncGenerator<string> {
      for (const sentence of ['One.', 'Two.', 'Three.', 'Four.']) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
        thought++;
        yield sentence;
      }
    };
    void speaker.say(slowly(), steady, () => undefined);
    await vi.advanceTimersByTimeAsync(1500);
    speaker.hush();
    await vi.runAllTimersAsync();
    expect(thought).toBe(2);
  });

  test('turns the music down while it speaks, and up again afterwards', async () => {
    const { speaker, speaking } = soundSystem();
    void speaker.say(saying('Listen.'), steady, () => undefined);
    await vi.advanceTimersByTimeAsync(300);
    expect(speaking.mock.lastCall).toEqual([true]);
    expect(speaker.speaking).toBe(true);
    await vi.runAllTimersAsync();
    expect(speaking.mock.lastCall).toEqual([false]);
    expect(speaker.speaking).toBe(false);
  });

  test('is quiet at once when hushed', async () => {
    const { speaker, played, speaking } = soundSystem();
    void speaker.say(saying('A very long story.'), steady, () => undefined);
    await vi.advanceTimersByTimeAsync(300);
    speaker.hush();
    expect(speaking.mock.lastCall).toEqual([false]);
    played.forEach((p) => expect(p.stopped).toBeLessThan(now() + 0.5));
    await vi.runAllTimersAsync();
    expect(speaker.speaking).toBe(false);
  });

  test('moves its jaw with the sound, and closes its mouth when there is none', async () => {
    const { speaker, heard } = soundSystem();
    const mouth = new Vector3(0, 20, -40);
    void speaker.say(saying('Hello.'), steady, () => undefined);
    await vi.advanceTimersByTimeAsync(300);
    heard.loudness = 0.15;
    for (let n = 0; n < 20; n++) speaker.update(1 / 60, mouth);
    expect(speaker.level).toBeGreaterThan(0.5);
    await vi.runAllTimersAsync();
    for (let n = 0; n < 60; n++) speaker.update(1 / 60, mouth);
    expect(speaker.level).toBeLessThan(0.01);
  });

  test('a voice that breaks lets the music come back', async () => {
    const { speaker, speaking } = soundSystem();
    const broken: VoiceSource = async function* () {
      throw new Error('gone');
    };
    await expect(speaker.say(saying('Hello.'), broken, () => undefined)).rejects.toThrow('gone');
    expect(speaking.mock.lastCall).toEqual([false]);
  });
});
