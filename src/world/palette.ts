import { hex, luminance, mixColor, scaleColor, type RGB } from '../shared/color';
import { lerp, smoothstep } from '../shared/math';

/** Everything that changes with the time of day. Colours are linear-light. */
export interface Palette {
  readonly zenith: RGB;
  /** The clean band between horizon and zenith. Without it, peach and blue blend to grey. */
  readonly middle: RGB;
  readonly horizon: RGB;
  /** Horizon colour in the direction of the sun. */
  readonly sunward: RGB;
  readonly sun: RGB;
  readonly sunPower: number;
  readonly cloudLit: RGB;
  readonly cloudShade: RGB;
  readonly ambientSky: RGB;
  readonly ambientGround: RGB;
  readonly stars: number;
}

interface Key extends Palette {
  readonly hour: number;
}

const key = (
  hour: number,
  sky: readonly [zenith: string, middle: string, horizon: string, sunward: string],
  light: readonly [sun: string, power: number],
  cloud: readonly [lit: string, shade: string],
  ambient: readonly [sky: string, ground: string],
  stars: number,
): Key => ({
  hour,
  zenith: hex(sky[0]),
  middle: hex(sky[1]),
  horizon: hex(sky[2]),
  sunward: hex(sky[3]),
  sun: hex(light[0]),
  sunPower: light[1],
  cloudLit: hex(cloud[0]),
  cloudShade: hex(cloud[1]),
  ambientSky: hex(ambient[0]),
  ambientGround: hex(ambient[1]),
  stars,
});

const KEYS: readonly Key[] = [
  key(0, ['#040b1c', '#0a1f37', '#15334d', '#1b3d57'], ['#a8c6f2', 0.9], ['#6a93bb', '#0c1a30'], ['#27405f', '#101a22'], 1),
  key(4.4, ['#0a1730', '#16324d', '#264c63', '#36586a'], ['#a8c6f2', 0.7], ['#6288a8', '#12233c'], ['#2b4763', '#121d25'], 0.95),
  key(5.5, ['#264a70', '#6f93a0', '#dd9f84', '#ff9f68'], ['#ff9c66', 0.6], ['#eda68e', '#38527a'], ['#5b7490', '#2c3a3a'], 0.3),
  key(6.4, ['#3a7ca6', '#a4d2cd', '#f8d2a2', '#ffb670'], ['#ffb173', 2.5], ['#ffe0bb', '#5b86ab'], ['#8fb4c6', '#5a6a4c'], 0),
  key(8.5, ['#3a88c4', '#9bd0de', '#e4f0e2', '#ffecc2'], ['#ffe2b4', 3.1], ['#fff6e4', '#7fabcb'], ['#a3c8dc', '#6f8258'], 0),
  key(12, ['#2571c0', '#76b9e5', '#cdeaf2', '#eef6ec'], ['#fff3da', 3.5], ['#ffffff', '#84b2d8'], ['#a6cdea', '#7a905c'], 0),
  key(15.5, ['#317ebe', '#8fc7de', '#e2eedd', '#ffedc2'], ['#ffe6b6', 3.2], ['#fff6e2', '#7fa9c9'], ['#a4c6da', '#7a8656'], 0),
  key(17.6, ['#35769e', '#b3cfb9', '#fdc981', '#ffa647'], ['#ffb35f', 2.9], ['#ffdba0', '#6885a8'], ['#92b0c0', '#75704a'], 0),
  key(18.5, ['#29507f', '#a98f98', '#f58f5f', '#ff7433'], ['#ff8646', 1.05], ['#ffa884', '#465c8a'], ['#6880a2', '#4a4740'], 0.1),
  key(19.6, ['#11264b', '#3d4f7c', '#bd6d70', '#e06c4e'], ['#c2b6d8', 0.35], ['#a87f94', '#20335c'], ['#3b5072', '#1f2a33'], 0.6),
  key(21, ['#050f26', '#0b2440', '#173a55', '#1e4059'], ['#a8c6f2', 0.8], ['#668fb6', '#0d1c34'], ['#294363', '#111c24'], 1),
];

const COLOURS = ['zenith', 'middle', 'horizon', 'sunward', 'sun', 'cloudLit', 'cloudShade', 'ambientSky', 'ambientGround'] as const;

const wrapHour = (hour: number): number => ((hour % 24) + 24) % 24;

export function mixPalettes(a: Palette, b: Palette, t: number): Palette {
  const colours = Object.fromEntries(COLOURS.map((name) => [name, mixColor(a[name], b[name], t)])) as Pick<
    Palette,
    (typeof COLOURS)[number]
  >;
  return { ...colours, sunPower: lerp(a.sunPower, b.sunPower, t), stars: lerp(a.stars, b.stars, t) };
}

export function paletteAt(hour: number): Palette {
  const h = wrapHour(hour);
  const next = KEYS.findIndex((k) => k.hour > h);
  const b = next === -1 ? KEYS[0] : KEYS[next];
  const a = next === -1 ? KEYS[KEYS.length - 1] : KEYS[next - 1];
  const span = (next === -1 ? 24 : b.hour) - a.hour;
  return mixPalettes(a, b, (h - a.hour) / span);
}

export interface Skies {
  readonly overcast: number;
  readonly storm: number;
  readonly mist: number;
}

const greyed = (c: RGB, tint: RGB, amount: number, dim: number): RGB =>
  scaleColor(mixColor(c, scaleColor(tint, luminance(c) / luminance(tint)), amount), dim);

const OVERCAST_TINT = hex('#9fb2bd');
const STORM_TINT = hex('#6f8794');

export function weathered(p: Palette, skies: Skies): Palette {
  const { overcast, storm, mist } = skies;
  if (overcast <= 0 && storm <= 0 && mist <= 0) return p;
  const tint = mixColor(OVERCAST_TINT, STORM_TINT, storm);
  const grey = Math.min(0.85, overcast * 0.62 + storm * 0.25 + mist * 0.3);
  const dim = 1 - overcast * 0.2 - storm * 0.42;
  const sky = (c: RGB): RGB => greyed(c, tint, grey, dim);
  return {
    zenith: mixColor(sky(p.zenith), sky(p.horizon), overcast * 0.35 + mist * 0.4),
    middle: mixColor(sky(p.middle), sky(p.horizon), overcast * 0.4 + mist * 0.4),
    horizon: sky(p.horizon),
    sunward: mixColor(sky(p.sunward), sky(p.horizon), overcast * 0.6),
    sun: greyed(p.sun, tint, overcast * 0.4, 1),
    sunPower: p.sunPower * (1 - overcast * 0.52) * (1 - storm * 0.5) * (1 - mist * 0.3),
    cloudLit: greyed(p.cloudLit, tint, grey * 0.8, 1 - overcast * 0.22 - storm * 0.45),
    cloudShade: greyed(p.cloudShade, tint, grey * 0.8, 1 - overcast * 0.12 - storm * 0.45),
    ambientSky: greyed(p.ambientSky, tint, grey * 0.6, 1 - storm * 0.35),
    ambientGround: greyed(p.ambientGround, tint, grey * 0.4, 1 - storm * 0.3),
    stars: p.stars * (1 - Math.min(1, overcast * 1.1 + mist * 0.6)),
  };
}

/** Hard starlight, almost no sky. */
export const SPACE: Palette = {
  zenith: [0.0016, 0.002, 0.007], middle: [0.003, 0.0032, 0.012], horizon: [0.006, 0.006, 0.02], sunward: [0.014, 0.01, 0.022],
  sun: [1, 0.95, 0.88], sunPower: 3.1,
  cloudLit: [0.01, 0.01, 0.03], cloudShade: [0.003, 0.003, 0.012],
  ambientSky: [0.16, 0.19, 0.34], ambientGround: [0.05, 0.055, 0.11], stars: 1,
};

/** Forty metres down: light from above, blue in every other direction. */
export const SEA: Palette = {
  zenith: [0.13, 0.62, 0.66], middle: [0.03, 0.31, 0.4], horizon: [0.008, 0.115, 0.19], sunward: [0.02, 0.2, 0.28],
  sun: [0.62, 1, 0.92], sunPower: 1.7,
  cloudLit: [0.006, 0.085, 0.14], cloudShade: [0.002, 0.028, 0.06],
  ambientSky: [0.09, 0.36, 0.43], ambientGround: [0.015, 0.1, 0.15], stars: 0,
};

type Vec = readonly [number, number, number];
const TILT = (32 * Math.PI) / 180;
const SOUTHWARD = 0.3;

const unit = (x: number, y: number, z: number): Vec => {
  const length = Math.hypot(x, y, z);
  return [x / length, y / length, z / length];
};

/** Mossback swims north (-z), so the sun crosses the sky behind the visitor. */
export function sunDirection(hour: number): Vec {
  const phase = ((wrapHour(hour) - 6) / 12) * Math.PI;
  const lift = Math.sin(phase);
  return unit(Math.cos(phase), lift * Math.cos(TILT), Math.abs(lift) * Math.sin(TILT) + SOUTHWARD);
}

const moonDirection = (hour: number): Vec => {
  const phase = ((wrapHour(hour + 6.6) - 0.0) / 13.2) * Math.PI;
  return unit(Math.cos(phase) * 0.9, Math.sin(phase) * 0.85, 0.55);
};

export interface KeyLight {
  readonly direction: Vec;
  /** 0..1, dips to zero while the sun and moon trade places. */
  readonly strength: number;
  readonly isMoon: boolean;
}

export function keyLight(hour: number): KeyLight {
  const sun = sunDirection(hour);
  if (sun[1] > 0) return { direction: sun, strength: smoothstep(0, 0.07, sun[1]), isMoon: false };
  const moon = moonDirection(hour);
  return { direction: moon, strength: smoothstep(0.02, 0.2, moon[1]) * smoothstep(0, -0.12, sun[1]), isMoon: true };
}
