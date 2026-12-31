import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { Helper } from '../src/shared/helper';
import { Ears, type Span } from '../src/voice/ears';
import { HEARING_RATE } from '../src/voice/microphone';

const microphone = vi.hoisted(() => ({
  onSound: (_: Float32Array): void => undefined,
  onLost: (): void => undefined,
  close: vi.fn(),
  /** What the browser does while it asks for permission. */
  permission: vi.fn(async (): Promise<void> => undefined),
}));
vi.mock('../src/voice/microphone', async (original) => ({
  ...(await original<typeof import('../src/voice/microphone')>()),
  openMicrophone: async (_: AudioContext, onSound: (piece: Float32Array) => void, onLost: () => void) => {
    await microphone.permission();
    Object.assign(microphone, { onSound, onLost });
    return { close: microphone.close };
  },
}));

const PIECE = 512;
const voice = (seconds: number): void => {
  for (let n = 0; n < (seconds * HEARING_RATE) / PIECE; n++) microphone.onSound(Float32Array.from({ length: PIECE }, (_, i) => 0.3 * Math.sin(((n * PIECE + i) / HEARING_RATE) * 2 * Math.PI * 190)));
};
const silence = (seconds: number): void => {
  for (let n = 0; n < (seconds * HEARING_RATE) / PIECE; n++) microphone.onSound(new Float32Array(PIECE));
};

function setting(understood: string, state = 'ready') {
  const asked: Float32Array[] = [];
  const helper = {
    state,
    ask: async function* (sound: Float32Array) {
      asked.push(sound);
      yield understood;
    },
  } as unknown as Helper<Float32Array, string>;
  const events = { heard: vi.fn(), sound: vi.fn(), hearing: vi.fn(), lost: vi.fn() };
  return { ears: new Ears(helper, events), events, asked };
}

const open = async (ears: Ears): Promise<void> => {
  await ears.start({} as AudioContext);
  silence(0.5);
};

describe('listening', () => {
  beforeEach(() => vi.clearAllMocks());

  test('passes on what somebody said once they have finished', async () => {
    const { ears, events } = setting('Make it snow.');
    await open(ears);
    voice(1.2);
    expect(events.hearing).toHaveBeenLastCalledWith(true);
    expect(events.heard).not.toHaveBeenCalled();
    silence(1.5);
    await vi.waitFor(() => expect(events.heard).toHaveBeenCalledWith('Make it snow.', expect.anything()));
    expect(events.hearing).toHaveBeenLastCalledWith(false);
  });

  test('never answers its own voice', async () => {
    const { ears, events, asked } = setting('Hello, little one.');
    await open(ears);
    ears.covered = true;
    voice(1.2);
    silence(1.5);
    ears.covered = false;
    silence(1);
    await Promise.resolve();
    expect(asked).toHaveLength(0);
    expect(events.heard).not.toHaveBeenCalled();
    expect(ears.level).toBeLessThan(0.05);
  });

  test('a cough is not a conversation', async () => {
    const { ears, events, asked } = setting('Thank you.');
    await open(ears);
    voice(0.3);
    silence(1.5);
    await vi.waitFor(() => expect(asked).toHaveLength(1));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(events.heard).not.toHaveBeenCalled();
  });

  test('says that there was a sound while it is still learning to understand', async () => {
    const { ears, events } = setting('', 'loading');
    await open(ears);
    voice(1.2);
    silence(1.5);
    expect(events.sound).toHaveBeenCalledOnce();
    expect(events.heard).not.toHaveBeenCalled();
  });

  test('knows when something was said, and not when it was understood', async () => {
    const { ears, events } = setting('I am a baker.');
    await open(ears);
    voice(2);
    silence(3);
    voice(1);
    silence(1.5);
    await vi.waitFor(() => expect(events.heard).toHaveBeenCalledTimes(2));
    const [first, second] = events.heard.mock.calls.map(([, spoken]) => spoken as Span);
    expect(first.to - first.from).toBeCloseTo(2, 0.9);
    expect(second.from - first.to, 'the silence in between').toBeCloseTo(3, 0.9);
  });

  test('writes down the last words at once when nobody wants to wait for a pause', async () => {
    const { ears, events } = setting('And that is how it ended.');
    await open(ears);
    voice(1.2);
    expect(events.heard).not.toHaveBeenCalled();
    await ears.settled();
    expect(events.heard).toHaveBeenCalledOnce();
    await ears.settled();
    expect(events.heard).toHaveBeenCalledOnce();
  });

  test('switching the microphone off in a speech keeps the last words, and in a conversation it does not', async () => {
    const { ears, events } = setting('And that is how it ended.');
    await open(ears);
    ears.speech = true;
    voice(1.2);
    ears.stop();
    await vi.waitFor(() => expect(events.heard).toHaveBeenCalledOnce());
    await open(ears);
    ears.speech = false;
    voice(1.2);
    ears.stop();
    await ears.settled();
    expect(events.heard).toHaveBeenCalledOnce();
  });

  test('a speech is cut at a breath, and never in the middle of a word', async () => {
    const { ears, asked } = setting('And then we built it again.');
    await open(ears);
    const sentence = (): void => {
      for (let word = 0; word < 10; word++) (voice(0.3), silence(0.1));
      silence(0.3);
    };
    ears.speech = true;
    for (let n = 0; n < 4; n++) sentence();
    expect(asked).toHaveLength(2);
    ears.speech = false;
    for (let n = 0; n < 2; n++) sentence();
    expect(asked, 'but a conversation waits for a real pause').toHaveLength(2);
  });

  test('closing the microphone really closes it', async () => {
    const { ears, events } = setting('Hello.');
    await open(ears);
    voice(0.6);
    ears.stop();
    expect(microphone.close).toHaveBeenCalledOnce();
    expect(ears.open).toBe(false);
    expect(ears.level).toBe(0);
    expect(events.hearing).toHaveBeenLastCalledWith(false);
  });

  test('an impatient second press does not open a second microphone', async () => {
    const { ears } = setting('Hello.');
    await Promise.all([ears.start({} as AudioContext), ears.start({} as AudioContext)]);
    expect(microphone.permission).toHaveBeenCalledOnce();
    ears.stop();
    expect(microphone.close).toHaveBeenCalledOnce();
  });

  test('a change of mind while the browser is still asking leaves nothing open', async () => {
    const { ears } = setting('Hello.');
    const opening = ears.start({} as AudioContext);
    ears.stop();
    await opening;
    expect(ears.open).toBe(false);
    expect(microphone.close).toHaveBeenCalledOnce();
    await ears.start({} as AudioContext);
    expect(ears.open).toBe(true);
  });

  test('a microphone that would not open can be tried again', async () => {
    const { ears } = setting('Hello.');
    microphone.permission.mockRejectedValueOnce(new Error('blocked'));
    await expect(ears.start({} as AudioContext)).rejects.toThrow('blocked');
    expect(ears.open).toBe(false);
    await ears.start({} as AudioContext);
    expect(ears.open).toBe(true);
  });

  test('notices when the microphone is unplugged', async () => {
    const { ears, events } = setting('Hello.');
    await open(ears);
    voice(0.6);
    microphone.onLost();
    expect(ears.open).toBe(false);
    expect(events.hearing).toHaveBeenLastCalledWith(false);
    expect(events.lost).toHaveBeenCalledOnce();
  });

  test('a model that fails is a warning, not a crash', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const helper = { state: 'ready', ask: () => { throw new Error('gone'); } } as unknown as Helper<Float32Array, string>;
    const events = { heard: vi.fn(), sound: vi.fn(), hearing: vi.fn(), lost: vi.fn() };
    const ears = new Ears(helper, events);
    await open(ears);
    voice(1.2);
    silence(1.5);
    await vi.waitFor(() => expect(warn).toHaveBeenCalled());
    expect(events.heard).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});
