import { lerp, seeded, smoothstep, TAU } from '../shared/math';

/** Sounds that are drawn once, sample by sample, and then played many times. */

export function whiteNoise(rate: number, seconds: number, seed: number): Float32Array {
  const random = seeded(seed);
  return Float32Array.from({ length: Math.floor(rate * seconds) }, () => random() * 2 - 1);
}

/** The echo of a very large, soft place. High sounds fade sooner than low ones. */
export function echo(rate: number, seconds: number, seed: number): Float32Array {
  const random = seeded(seed);
  let low = 0;
  return Float32Array.from({ length: Math.floor(rate * seconds) }, (_, i) => {
    const t = i / (rate * seconds);
    const openness = lerp(0.5, 0.06, t ** 0.5);
    low += (random() * 2 - 1 - low) * openness;
    const build = Math.min(1, i / (rate * 0.03));
    return low * build * (1 - t) ** 2.6;
  });
}

/** The note a plucked metal tongue makes. Drawn at one pitch and played at any. */
export const PLUCK_HZ = 523.25;
const PARTIALS: readonly (readonly [ratio: number, level: number, decay: number])[] = [[1, 1, 2.2], [2.002, 0.22, 3.4], [3.01, 0.1, 6], [5.42, 0.12, 14], [8.9, 0.05, 26]];

export function pluck(rate: number): Float32Array {
  const seconds = 2.6;
  return Float32Array.from({ length: Math.floor(rate * seconds) }, (_, i) => {
    const t = i / rate;
    const body = PARTIALS.reduce((sum, [ratio, level, decay]) => sum + Math.sin(TAU * PLUCK_HZ * ratio * t) * level * Math.exp(-decay * t), 0);
    return body * Math.min(1, t / 0.003) * Math.min(1, (seconds - t) * 8) * 0.6;
  });
}

/** One small bird, saying one small thing. */
export function chirp(rate: number, seed: number): Float32Array {
  const random = seeded(seed);
  const notes = Array.from({ length: 2 + Math.floor(random() * 4) }, () => ({
    from: lerp(2300, 4600, random()), bend: lerp(-900, 1300, random()), seconds: lerp(0.05, 0.16, random()), gap: lerp(0.03, 0.1, random()), trill: random() < 0.3 ? lerp(24, 44, random()) : 0,
  }));
  const total = notes.reduce((n, s) => n + s.seconds + s.gap, 0.05);
  const out = new Float32Array(Math.ceil(total * rate));
  let at = 0;
  let phase = 0;
  for (const n of notes) {
    const count = Math.floor(n.seconds * rate);
    for (let i = 0; i < count; i++) {
      const t = i / count;
      const wobble = n.trill ? Math.sin((TAU * n.trill * i) / rate) * 260 : 0;
      phase += (n.from + n.bend * Math.sin(t * Math.PI * 0.8) + wobble) / rate;
      out[at + i] = (Math.sin(TAU * phase) + 0.18 * Math.sin(2 * TAU * phase)) * Math.sin(Math.PI * t) ** 1.4 * 0.6;
    }
    at += count + Math.floor(n.gap * rate);
  }
  return out;
}

/** A cricket in the grass, long enough that the repeat is hard to notice. */
export function cricket(rate: number, seed: number): Float32Array {
  const random = seeded(seed);
  const seconds = 6;
  const out = new Float32Array(Math.floor(rate * seconds));
  const pitch = lerp(3900, 4700, random());
  for (let start = 0.1; start < seconds - 0.4; start += lerp(0.55, 0.95, random())) {
    for (let pulse = 0; pulse < 3; pulse++) {
      const from = Math.floor((start + pulse * 0.038) * rate);
      const count = Math.floor(0.026 * rate);
      for (let i = 0; i < count; i++) out[from + i] = Math.sin((TAU * pitch * i) / rate) * Math.sin((Math.PI * i) / count) * 0.5;
    }
  }
  return out;
}

/** A bubble: a short note that rises as it nears the surface. */
export function bubble(rate: number, seed: number): Float32Array {
  const random = seeded(seed);
  const from = lerp(260, 720, random());
  const seconds = lerp(0.09, 0.2, random());
  let phase = 0;
  return Float32Array.from({ length: Math.floor(rate * seconds) }, (_, i) => {
    const t = i / (rate * seconds);
    phase += (from * (1 + t * 1.1)) / rate;
    return Math.sin(TAU * phase) * Math.sin(Math.PI * t) * (1 - t * 0.5) * 0.5;
  });
}

/** Whales sing low, so their songs need few samples. */
export const WHALE_RATE = 12000;
const WHALE_HARMONICS = 7;

/** Slow glides that swell and sink, in a throat the size of a church. */
export function whaleSong(seed: number): Float32Array {
  const random = seeded(seed);
  const calls = Array.from({ length: 2 + Math.floor(random() * 2) }, () => ({
    from: lerp(80, 150, random()), over: lerp(170, 320, random()), to: lerp(64, 130, random()), crest: lerp(0.25, 0.6, random()), seconds: lerp(2, 3.6, random()), gap: lerp(0.2, 0.9, random()),
  }));
  const out = new Float32Array(Math.ceil(calls.reduce((n, c) => n + c.seconds + c.gap, 0.05) * WHALE_RATE));
  let at = 0;
  for (const { from, over, to, crest, seconds, gap } of calls) {
    const count = Math.floor(seconds * WHALE_RATE);
    let phase = 0;
    for (let i = 0; i < count; i++) {
      const t = i / count;
      const glide = t < crest ? lerp(from, over, smoothstep(0, crest, t)) : lerp(over, to, smoothstep(crest, 1, t));
      const hz = glide * (1 + Math.sin((TAU * 4.3 * i) / WHALE_RATE) * 0.011 * t);
      phase += hz / WHALE_RATE;
      const throat = lerp(260, 620, Math.sin(Math.PI * t));
      let voice = 0;
      for (let h = 1; h <= WHALE_HARMONICS; h++) voice += Math.sin(TAU * phase * h) * (0.5 / h ** 1.6 + 0.4 * Math.exp(-(((h * hz - throat) / 190) ** 2)));
      out[at + i] = voice * Math.sin(Math.PI * t) ** 1.2 * 0.5;
    }
    at += count + Math.floor(gap * WHALE_RATE);
  }
  return out;
}

const PURR_SECONDS = 4;
/** Flutters in a second. Everything in it fits a whole number of times into the loop. */
const FLUTTERS = 21;
const PURR_VOICES: readonly (readonly [hz: number, level: number])[] = [[63, 1], [84, 0.8], [126, 0.5], [168, 0.34], [231, 0.16]];

/** What a turtle the size of an island does when it is stroked. Breathes in and out once, and then begins again. */
export function purr(rate: number): Float32Array {
  return Float32Array.from({ length: PURR_SECONDS * rate }, (_, i) => {
    const t = i / rate;
    const breath = 0.72 + 0.28 * Math.sin((TAU * t) / PURR_SECONDS);
    const flutter = (0.5 + 0.5 * Math.sin(TAU * FLUTTERS * t)) ** 1.6;
    const body = PURR_VOICES.reduce((sum, [hz, level]) => sum + Math.sin(TAU * hz * t + hz) * level, 0);
    return body * (0.25 + 0.75 * flutter) * breath * 0.34;
  });
}
