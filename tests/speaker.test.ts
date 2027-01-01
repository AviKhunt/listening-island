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
  readonly sound: Float32Array;
  stopped: number | null;
}

/** Long enough to hear, and to find out whether something was cut off there. */
const AN_EDGE = Math.round(RATE * 0.005);
const loudest = (sound: Float32Array): number => sound.reduce((most, v) => Math.max(most, Math.abs(v)), 0);

/** Every silence between two pieces, and how loud it was right before and after. A loud edge is a word that was cut in two. */
const holesIn = (played: readonly Played[]): { readonly seconds: number; readonly edge: number }[] =>
  played.slice(1).flatMap((piece, i) => {
    const before = played[i];
    const seconds = piece.at - (before.at + before.seconds);
    return seconds > 0.005 ? [{ seconds, edge: Math.max(loudest(before.sound.slice(-AN_EDGE)), loudest(piece.sound.slice(0, AN_EDGE))) }] : [];
  });

/** A sound system that keeps time but makes no noise. */
function soundSystem() {
  const played: Played[] = [];
  const heard = { loudness: 0 };
  /** How much of the difference between loud and quiet is taken away. */
  const ratios = vi.fn();
  let willing = Infinity;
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
    readonly ratio = { setValueAtTime: ratios };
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
    constructor(_: unknown, private readonly options: { readonly buffer: { readonly seconds: number; readonly sound: Float32Array } }) {
      super();
    }
    start(at: number): void {
      if (played.length >= willing) throw new Error('The sound system has had enough.');
      this.entry = { at, ...this.options.buffer, stopped: null };
      played.push(this.entry);
      whenItIs(at + this.entry.seconds, () => this.onended?.());
    }
    stop(at: number): void {
      if (this.entry) this.entry.stopped = at;
      whenItIs(at, () => this.onended?.());
    }
  }
  ['GainNode', 'AnalyserNode', 'PannerNode', 'BiquadFilterNode', 'DynamicsCompressorNode'].forEach((name) => vi.stubGlobal(name, Wire));
  vi.stubGlobal('AudioBufferSourceNode', Source);
  const speaking = vi.fn();
  const room = {
    context: { sampleRate: RATE, get currentTime() { return time(); } },
    voice: new Wire(),
    echoes: { voice: new Wire() },
    draw: ([sound]: readonly Float32Array[]) => ({ seconds: sound.length / RATE, sound }),
    ease: vi.fn(),
    speaking,
  } as unknown as Room;
  return { speaker: new Speaker(room), played, heard, speaking, ratios, hold, refuseAfter: (count: number): void => void (willing = count) };
}

/** Half a second of sound for every sentence, in small pieces. */
const HALF = 0.5;
const steady: VoiceSource = async function* () {
  for (let n = 0; n < 5; n++) yield new Float32Array((MURMUR_RATE * HALF) / 5).fill(0.2);
};
async function* saying(...sentences: readonly string[]): AsyncGenerator<string> {
  yield* sentences;
}

/** As much as the voice makes at a time. */
const PIECE = 0.16;
const [WORD, BETWEEN] = [0.32, 0.16];
/** Sixteen syllables, which take about four seconds to say. */
const LONG_SENTENCE = 'I remember when the moon was a little closer to the sea than it is.';
const LONG_SECONDS = 4;

/** Words with silence between them, made a piece at a time. `speed` says how many seconds of sound are made in one second, and may change on the way. */
const wordByWord = (speed: (made: number) => number, isQuiet = (t: number): boolean => t % (WORD + BETWEEN) >= WORD): VoiceSource =>
  async function* () {
    for (let made = 0; made < LONG_SECONDS; made += PIECE) {
      await new Promise((resolve) => setTimeout(resolve, (PIECE / speed(made)) * 1000));
      yield Float32Array.from({ length: MURMUR_RATE * PIECE }, (_, i) => {
        const t = made + i / MURMUR_RATE;
        return isQuiet(t) ? 0 : 0.3 * Math.sin(2 * Math.PI * 150 * t);
      });
    }
  };

/** Every sample of 26 sentences is made and looked at, which takes a busy computer a while. */
const MANY_SENTENCES_MS = 40_000;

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
    await vi.waitFor(() => expect(total()).toBeCloseTo(2, 2), { timeout: A_SLOW_MACHINE });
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
    expect(speaking.mock.lastCall).toEqual([true, 'speech']);
    expect(speaker.speaking).toBe(true);
    await vi.runAllTimersAsync();
    expect(speaking.mock.lastCall).toEqual([false]);
    expect(speaker.speaking).toBe(false);
  });

  test('evens out speech, and lets a song swell and fade', async () => {
    const { speaker, ratios, speaking } = soundSystem();
    void speaker.say(saying('It rained.'), steady, () => undefined);
    await vi.runAllTimersAsync();
    expect(ratios.mock.lastCall?.[0]).toBeGreaterThan(1);
    void speaker.sing(new Float32Array(MURMUR_RATE));
    expect(ratios.mock.lastCall?.[0]).toBe(1);
    expect(speaking).toHaveBeenLastCalledWith(true, 'song');
    await vi.runAllTimersAsync();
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

  test('a quick computer speaks at once and without a pause', async () => {
    const { speaker, played } = soundSystem();
    const from = now();
    void speaker.say(saying(LONG_SENTENCE), wordByWord(() => 2.5), () => undefined);
    await vi.runAllTimersAsync();
    expect(played[0].at - from).toBeLessThan(0.5);
    expect(holesIn(played)).toEqual([]);
  });

  test('a computer that makes speech slower than it is spoken waits first, and then says all of it in one go', async () => {
    const { speaker, played } = soundSystem();
    void speaker.say(saying(LONG_SENTENCE), wordByWord(() => 0.6), () => undefined);
    await vi.runAllTimersAsync();
    expect(played.reduce((sum, p) => sum + p.seconds, 0), 'nothing is left out').toBeCloseTo(LONG_SECONDS / PACE, 1);
    expect(holesIn(played)).toEqual([]);
  });

  test.each([0.4, 0.25, 0.12])('a computer that becomes busy in the middle of a sentence, and then makes %f seconds of it in one, never cuts a word in two', async (busy) => {
    for (const change of [0.6, 0.9, 1.2, 1.7, 2.3]) {
      const { speaker, played } = soundSystem();
      void speaker.say(saying(LONG_SENTENCE), wordByWord((made) => (made < change ? 3 : busy)), () => undefined);
      await vi.runAllTimersAsync();
      expect(played.reduce((sum, p) => sum + p.seconds, 0), 'nothing is left out').toBeCloseTo(LONG_SECONDS / PACE, 1);
      holesIn(played).forEach(({ edge, seconds }) => expect(edge, `a silence of ${seconds} seconds after ${change}`).toBeLessThan(0.05));
    }
  });

  test('a very slow computer pauses between two words, and not at the short silence inside one', async () => {
    // Every word has a closed sound in the middle of it, as in "ladder", which is quiet for a moment too.
    const [syllable, closed, between] = [0.2, 0.07, 0.16];
    const whole = 2 * syllable + closed + between;
    const isClosed = (t: number): boolean => t % whole >= syllable && t % whole < syllable + closed;
    let pauses = 0;
    for (let change = 0.5; change < 3; change += 0.1) {
      const { speaker, played } = soundSystem();
      void speaker.say(saying(LONG_SENTENCE), wordByWord((made) => (made < change ? 3 : 0.2), (t) => isClosed(t) || t % whole >= whole - between), () => undefined);
      await vi.runAllTimersAsync();
      const starts = played.map((_, i) => played.slice(0, i).reduce((sum, p) => sum + p.seconds, 0) * PACE);
      const pausedAt = played.flatMap((piece, i) => (i > 0 && piece.at - (played[i - 1].at + played[i - 1].seconds) > 0.005 ? [starts[i]] : []));
      pauses += pausedAt.length;
      expect(pausedAt.filter(isClosed), `busy after ${change} seconds`).toEqual([]);
    }
    expect(pauses, 'it has to pause somewhere').toBeGreaterThan(10);
  }, MANY_SENTENCES_MS);

  test('a pause in the middle of a sentence is still part of speaking, so that it does not listen to itself', async () => {
    const { speaker, played } = soundSystem();
    const quiet: boolean[] = [];
    const said = speaker.say(saying(LONG_SENTENCE), wordByWord((made) => (made < 1.2 ? 3 : 0.12)), () => undefined);
    let done = false;
    void said.then(() => (done = true));
    while (!done) {
      await vi.advanceTimersByTimeAsync(50);
      if (played.length > 0 && !done) quiet.push(speaker.speaking);
    }
    expect(holesIn(played).length).toBeGreaterThan(0);
    expect(quiet.every(Boolean)).toBe(true);
    expect(speaker.speaking).toBe(false);
  });

  test('a thought that was interrupted does not make the next one wait', async () => {
    const { speaker, played } = soundSystem();
    void speaker.say(saying(LONG_SENTENCE), wordByWord(() => 2.5), () => undefined);
    await vi.advanceTimersByTimeAsync(300);
    const before = played.length;
    const from = now();
    // The worker still sends one piece of the old thought before it begins with the new one.
    void speaker.say(saying(LONG_SENTENCE), async function* (sentence) {
      await new Promise((resolve) => setTimeout(resolve, 2500));
      yield* wordByWord(() => 2.5)(sentence);
    }, () => undefined);
    await vi.runAllTimersAsync();
    expect(played[before].at - from).toBeLessThan(2.5 + 0.5);
  });

  test('silence before the first word is not the first word', async () => {
    const { speaker, played } = soundSystem();
    const slowly: VoiceSource = async function* (sentence) {
      yield new Float32Array(MURMUR_RATE * 0.2);
      yield* wordByWord(() => 0.04)(sentence);
    };
    const shown: number[] = [];
    void speaker.say(saying(LONG_SENTENCE), slowly, () => shown.push(now()));
    await vi.runAllTimersAsync();
    const first = played.find(({ sound }) => loudest(sound) > 0.05);
    expect(shown[0]).toBeGreaterThan((first?.at ?? 0) - 0.3);
  });

  test('a song that cannot be played does not leave it speaking for ever', async () => {
    const { speaker, refuseAfter } = soundSystem();
    refuseAfter(1);
    await Promise.all([expect(speaker.sing(new Float32Array(MURMUR_RATE * 2))).rejects.toThrow(), vi.runAllTimersAsync()]);
    await vi.runAllTimersAsync();
    expect(speaker.speaking).toBe(false);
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
