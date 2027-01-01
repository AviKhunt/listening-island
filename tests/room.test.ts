import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { Room } from '../src/audio/room';

/** Remembers how strong it was made, and what it leads to. */
class Wire {
  readonly gain: { value: number; setTargetAtTime: (to: number) => void };
  readonly frequency = { setTargetAtTime: vi.fn() };
  readonly next: Wire[] = [];
  constructor(_: unknown, options: { readonly gain?: number } = {}) {
    this.gain = { value: options.gain ?? 1, setTargetAtTime: (to) => void (this.gain.value = to) };
  }
  connect(to: Wire): Wire {
    this.next.push(to);
    return to;
  }
}

const FULL = { voice: 1, music: 1, world: 1 };
const context = { sampleRate: 8000, currentTime: 0, destination: new Wire(null) } as unknown as AudioContext;
const strengths = ({ voice, music, world, echoes }: Room) => ({ voice: voice.gain.value, music: music.gain.value, world: world.gain.value, echoes: [echoes.voice.gain.value, echoes.music.gain.value, echoes.world.gain.value] });

beforeEach(() => {
  ['GainNode', 'DynamicsCompressorNode', 'BiquadFilterNode', 'ConvolverNode'].forEach((name) => vi.stubGlobal(name, Wire));
  vi.stubGlobal('AudioBuffer', class { copyToChannel(): void {} });
});
afterEach(() => void vi.unstubAllGlobals());

test('every sound can be turned down without touching the others, and its echo goes with it', () => {
  const room = new Room(context);
  const before = strengths(room);
  room.setVolumes({ ...FULL, voice: 0 });
  expect(strengths(room)).toEqual({ ...before, voice: 0, echoes: [0, 1, 1] });
  room.setVolumes({ ...FULL, music: 0 });
  expect(strengths(room)).toEqual({ ...before, music: 0, echoes: [1, 0, 1] });
  room.setVolumes(FULL);
  expect(strengths(room)).toEqual(before);
});

test('music and weather step back while the turtle speaks, and come back afterwards', () => {
  const room = new Room(context);
  const reaching = (from: Wire, share = 1): number => from.next.reduce((most, wire) => Math.max(most, wire.next.length === 0 ? share : reaching(wire, share * wire.gain.value)), 0);
  const loudness = () => ({ voice: reaching(room.voice as unknown as Wire), music: reaching(room.music as unknown as Wire), world: reaching(room.world as unknown as Wire) });
  const before = loudness();
  room.speaking(true);
  const during = loudness();
  expect(during.voice).toBe(before.voice);
  expect(during.music).toBeLessThan(before.music / 2);
  expect(during.world).toBeLessThan(before.world * 0.7);
  expect(during.world, 'the rain does not stop').toBeGreaterThan(before.world * 0.3);
  room.speaking(false);
  expect(loudness()).toEqual(before);
  room.speaking(true, 'song');
  expect(loudness().music, 'a song keeps more of its music').toBeGreaterThan(during.music);
});

test('half way up sounds about half as loud, which takes a quarter of the strength', () => {
  const room = new Room(context);
  const before = strengths(room).world;
  room.setVolumes({ ...FULL, world: 0.5 });
  expect(strengths(room).world).toBeCloseTo(before / 4);
});
