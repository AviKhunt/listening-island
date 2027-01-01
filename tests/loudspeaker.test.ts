import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { Loudspeaker } from '../src/app/loudspeaker';
import type { Sound } from '../src/app/sound';

const ON = { sound: true, voice: 1, music: 1, world: 1 };
/** Browsers stay silent, and some do not even answer, until somebody has pressed something. */
let hasPressed = true;
let waiting: (() => void)[] = [];

class FakeContext {
  resume(): Promise<void> {
    if (!hasPressed) return new Promise((done) => waiting.push(done));
    waiting.forEach((done) => done());
    return Promise.resolve();
  }
}

function setting(settings = ON) {
  const room = { mute: vi.fn(), setVolumes: vi.fn() };
  const make = vi.fn(() => ({ room }) as unknown as Sound);
  return { room, make, speaker: new Loudspeaker(settings, make), isMuted: () => room.mute.mock.lastCall?.[0] };
}

beforeEach(() => {
  [hasPressed, waiting] = [true, []];
  vi.stubGlobal('AudioContext', FakeContext);
});
afterEach(() => void vi.unstubAllGlobals());

test('is opened once, and as loud as the visitor wanted it', async () => {
  const { speaker, make, room, isMuted } = setting({ ...ON, music: 0.5 });
  expect(await speaker.open()).toBe(await speaker.open());
  expect(make).toHaveBeenCalledOnce();
  expect(room.setVolumes).toHaveBeenLastCalledWith({ ...ON, music: 0.5 });
  expect(isMuted()).toBe(false);
});

test('opened too early, it begins with the next press', async () => {
  const { speaker } = setting();
  hasPressed = false;
  const early = speaker.open();
  await Promise.resolve();
  expect(speaker.sound).toBeNull();
  hasPressed = true;
  expect(await speaker.open()).not.toBeNull();
  expect(await early).toBe(speaker.sound);
});

test('stays silent beside the film, whatever is changed in the meantime', async () => {
  const { speaker, isMuted } = setting();
  speaker.stepAside(true);
  await speaker.open();
  expect(isMuted(), 'opened during the film').toBe(true);
  speaker.adjust({ ...ON, music: 0.2 });
  expect(isMuted(), 'made quieter during the film').toBe(true);
  speaker.stepAside(false);
  expect(isMuted()).toBe(false);
  speaker.adjust({ ...ON, sound: false });
  speaker.stepAside(false);
  expect(isMuted(), 'switched off by the visitor').toBe(true);
});

test('a browser without sound says so, and may be asked again', async () => {
  const warned = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.stubGlobal('AudioContext', class { constructor() { throw new DOMException('no', 'NotSupportedError'); } });
  const { speaker } = setting();
  expect(await speaker.open()).toBeNull();
  vi.stubGlobal('AudioContext', FakeContext);
  expect(await speaker.open()).not.toBeNull();
  expect(warned).toHaveBeenCalledOnce();
  warned.mockRestore();
});
