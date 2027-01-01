import { clamp, lerp } from '../shared/math';
import type { Air } from '../world/director';
import type { Room } from './room';
import { bubble, chirp, cricket, purr, WHALE_RATE, whaleSong, whiteNoise } from './tones';

const VARIETY = 8;
const BIRDS_PER_SECOND = 0.55;
const BUBBLES_PER_SECOND = 0.9;
const DROPS_PER_SECOND = 9;
const SPEED_OF_SOUND = 120;
const WHALE_SONGS = 3;
const PURR = 0.5;
/** Seconds a whale waits before she sings again. */
const WHALE_PAUSE = [16, 34] as const;

interface Bed {
  readonly gain: GainNode;
  readonly filter: BiquadFilterNode;
}

/** Wind, weather and small lives. Every sound is made here; nothing is a recording. */
export class Ambience {
  /** The ground shaking, 0..1. */
  rumble = 0;
  /** How good a hand on its head feels, 0..1. */
  bliss = 0;
  private readonly noise: AudioBuffer;
  private readonly chirps: readonly AudioBuffer[];
  private readonly bubbles: readonly AudioBuffer[];
  private readonly whales: readonly AudioBuffer[];
  private whaleIn = 0;
  private readonly wind: Bed;
  private readonly leaves: Bed;
  private readonly rain: Bed;
  private readonly shaking: Bed;
  private readonly depths: Bed;
  private readonly crickets: GainNode;
  private readonly purring: GainNode;
  private clock = 0;

  constructor(private readonly room: Room) {
    const { context } = room;
    const rate = context.sampleRate;
    const many = (make: (rate: number, seed: number) => Float32Array): AudioBuffer[] => Array.from({ length: VARIETY }, (_, i) => room.draw([make(rate, i + 1)]));
    this.noise = room.draw([whiteNoise(rate, 7, 11), whiteNoise(rate, 7, 12)]);
    this.chirps = many(chirp);
    this.bubbles = many(bubble);
    this.whales = Array.from({ length: WHALE_SONGS }, (_, i) => room.draw([whaleSong(i + 2)], WHALE_RATE));
    this.wind = this.bed('bandpass', 260, 0.6);
    this.leaves = this.bed('bandpass', 3400, 0.5);
    this.rain = this.bed('highpass', 1500, 0.3);
    this.shaking = this.bed('lowpass', 70, 0.9);
    this.depths = this.bed('lowpass', 160, 0.8);
    this.crickets = new GainNode(context, { gain: 0 });
    this.crickets.connect(room.world);
    this.purring = new GainNode(context, { gain: 0 });
    this.purring.connect(room.world);
    const humming = new AudioBufferSourceNode(context, { buffer: room.draw([purr(rate)]), loop: true });
    humming.connect(this.purring);
    humming.start();
    [-0.7, 0.25, 0.8].forEach((pan, i) => {
      const source = new AudioBufferSourceNode(context, { buffer: room.draw([cricket(rate, i + 3)]), loop: true, playbackRate: lerp(0.94, 1.06, i / 2) });
      source.connect(new StereoPannerNode(context, { pan })).connect(this.crickets);
      source.start(0, i * 1.7);
    });
  }

  /** `night` and the weather decide who is awake. `moving` is how fast you are travelling. */
  update(dt: number, air: Air, night: number, moving: number): void {
    this.clock += dt;
    const { room } = this;
    const here = (1 - air.space) * (1 - air.sea);
    const gust = 0.5 + 0.5 * Math.sin(this.clock * 0.31) * Math.sin(this.clock * 0.13 + 1);
    const blow = clamp(air.wind * 0.6 + moving * 0.4) * here;
    room.ease(this.wind.gain.gain, (0.05 + 0.2 * blow) * lerp(0.6, 1.2, gust) * here, 0.6);
    room.ease(this.wind.filter.frequency, lerp(190, 520, clamp(blow * gust * 1.4)), 0.8);
    room.ease(this.leaves.gain.gain, 0.022 * lerp(0.3, 1.5, gust) * (0.4 + air.wind) * here, 0.7);
    room.ease(this.rain.gain.gain, air.rain * 0.13 * here, 0.5);
    room.ease(this.shaking.gain.gain, this.rumble * 1.5, 0.12);
    room.ease(this.depths.gain.gain, air.sea * 0.5 + air.space * 0.06, 0.8);
    room.ease(this.crickets.gain, night * (air.season[1] + air.season[0] * 0.5 + air.season[2] * 0.3) * (1 - air.rain) * here * 0.045, 1.2);
    room.ease(this.purring.gain, this.bliss * PURR, 0.25);
    room.submerge(air.sea);

    this.singWhale(dt, air.wonders.whale);
    const chance = (perSecond: number): boolean => Math.random() < perSecond * dt;
    const awake = (1 - night) * (1 - air.rain) * (1 - air.snow * 0.8) * here;
    if (chance(BIRDS_PER_SECOND * awake)) this.play(this.pick(this.chirps), { level: lerp(0.02, 0.07, Math.random()), speed: lerp(0.8, 1.2, Math.random()), echo: 0.5 });
    if (chance(BUBBLES_PER_SECOND * air.sea)) this.play(this.pick(this.bubbles), { level: 0.16, speed: lerp(0.6, 1.3, Math.random()), echo: 0.4 });
    if (chance(DROPS_PER_SECOND * air.rain * here)) this.play(this.pick(this.bubbles), { level: 0.03, speed: lerp(2.6, 5, Math.random()), echo: 0.1 });
  }

  /** She announces herself when she comes, then sings now and then while she stays. */
  private singWhale(dt: number, presence: number): void {
    if (presence < 0.15) {
      this.whaleIn = 0;
      return;
    }
    this.whaleIn -= dt;
    if (this.whaleIn > 0) return;
    this.whaleIn = lerp(...WHALE_PAUSE, Math.random());
    this.play(this.pick(this.whales), { level: 0.3 * presence ** 0.5, speed: lerp(0.86, 1.06, Math.random()), echo: 1.1 });
  }

  /** Thunder follows the flash after some seconds. */
  thunder(delay: number, strength: number): void {
    this.boom({ delay, level: strength * 1.1, from: lerp(220, 900, strength), to: 60, seconds: lerp(3, 5.5, strength), attack: 0.02 });
  }

  /** A firework: the pop, then what comes back from the clouds. */
  burst(distance: number): void {
    const delay = distance / SPEED_OF_SOUND / 3;
    this.boom({ delay, level: 0.5, from: 1700, to: 90, seconds: 1.1, attack: 0.002 });
    this.crackle(delay + 0.35);
  }

  /** One footfall. */
  step(surface: 'grass' | 'path' | 'water'): void {
    const sounds = { grass: { from: 1500, to: 500, level: 0.05, seconds: 0.13 }, path: { from: 2600, to: 900, level: 0.05, seconds: 0.08 }, water: { from: 900, to: 260, level: 0.16, seconds: 0.3 } } as const;
    this.boom({ delay: 0, attack: 0.008, ...sounds[surface] });
  }

  private bed(type: BiquadFilterType, frequency: number, Q: number): Bed {
    const { context } = this.room;
    const source = new AudioBufferSourceNode(context, { buffer: this.noise, loop: true });
    const filter = new BiquadFilterNode(context, { type, frequency, Q });
    const gain = new GainNode(context, { gain: 0 });
    source.connect(filter).connect(gain).connect(this.room.world);
    source.start(0, Math.random() * 6);
    return { gain, filter };
  }

  private pick(from: readonly AudioBuffer[]): AudioBuffer {
    return from[Math.floor(Math.random() * from.length)];
  }

  private play(buffer: AudioBuffer, { level, speed, echo }: { readonly level: number; readonly speed: number; readonly echo: number }): void {
    const { context } = this.room;
    const source = new AudioBufferSourceNode(context, { buffer, playbackRate: speed });
    const gain = new GainNode(context, { gain: level });
    source.connect(gain).connect(new StereoPannerNode(context, { pan: Math.random() * 1.8 - 0.9 })).connect(this.room.world);
    gain.connect(new GainNode(context, { gain: echo })).connect(this.room.echoes.world);
    source.start();
  }

  private boom({ delay, level, from, to, seconds, attack }: { readonly delay: number; readonly level: number; readonly from: number; readonly to: number; readonly seconds: number; readonly attack: number }): void {
    const { context } = this.room;
    const at = context.currentTime + delay;
    const source = new AudioBufferSourceNode(context, { buffer: this.noise });
    const filter = new BiquadFilterNode(context, { type: 'lowpass', frequency: from, Q: 0.4 });
    const gain = new GainNode(context, { gain: 0 });
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + seconds);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0004, at + seconds);
    source.connect(filter).connect(gain).connect(this.room.world);
    gain.connect(new GainNode(context, { gain: 0.3 })).connect(this.room.echoes.world);
    source.start(at, Math.random() * 1.2, seconds + 0.1);
  }

  private crackle(delay: number): void {
    for (let i = 0; i < 12; i++) this.boom({ delay: delay + Math.random() * 0.8, level: 0.05, from: 6000, to: 2600, seconds: 0.05, attack: 0.001 });
  }
}
