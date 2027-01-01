import { AdditiveBlending, BufferAttribute, BufferGeometry, Points, ShaderMaterial, Vector3, type IUniform } from 'three';
import type { Env } from '../render/env';
import { ENV_UNIFORMS, NOISE } from '../render/glsl';
import { clamp, damp, lerp, seeded, smoothstep, TAU } from '../shared/math';
import { starsAlong, type Direction, type Drawing } from './drawing';
import { layoutStars, scatterInk, WIDEST, type Ink } from './starwriting';

const SCATTERED = 3600;
/** Faint ones crowded along the river of the galaxy. */
const CROWDED = 6400;
const COUNT = SCATTERED + CROWDED;
/** Stars that leave their places to write. The rest stay as the sky behind them. */
const SCRIBES = 1500;
const PER_LETTER = 240;
/** The same plane the sky paints its glow along. */
const RIVER_POLE = new Vector3(0.62, 0.34, -0.44).normalize();
const RIVER_ACROSS = new Vector3(0, 1, 0).cross(RIVER_POLE).normalize();
const RIVER_ALONG = RIVER_POLE.clone().cross(RIVER_ACROSS);
const RIVER_WIDTH = 0.42;
const MORPH_SECONDS = 4.6;

const VERTEX = /* glsl */ `
${ENV_UNIFORMS}
${NOISE}
attribute vec4 word;   // xyz: place in the writing, w: 1 when used
attribute vec4 past;   // where it stood in the previous writing
attribute vec4 look;   // magnitude, warmth, phase, delay
uniform float uMorph;
uniform float uPixel;
uniform float uWriting;
varying vec3 vColor;
varying float vGlow;
void main() {
  float t = clamp(uMorph * 1.9 - look.w * .9, 0., 1.);
  t = t * t * (3. - 2. * t);
  vec3 from = past.w > .5 ? past.xyz : position;
  vec3 to = word.w > .5 ? word.xyz : position;
  vec3 d = mix(from, to, t);
  // They leave in a slow swirl rather than a straight line.
  float away = sin(t * 3.14159) * step(.0001, distance(from, to));
  float a = look.z * 6.283 + t * 3.;
  d += (vec3(cos(a), sin(a) * .7, sin(a * 1.3) * .3)) * away * .1;
  d = normalize(d);
  float written = mix(past.w, word.w, t);
  float twinkle = .72 + .28 * sin(uTime * (1.4 + look.z * 2.6) + look.z * 90.);
  float air = mix(smoothstep(-.02, .3, d.y), 1., uRealm.x);
  float bright = mix(look.x, .5 + look.x * .95, written) * mix(twinkle, .86 + .14 * twinkle, written);
  // The sky behind the words steps back so they can be read.
  float near = smoothstep(.75, .2, abs(asin(clamp(d.y, -1., 1.)) - .66)) * smoothstep(.1, .6, -d.z);
  bright *= mix(1., mix(.35, 1., written), uWriting * near);
  vColor = mix(vec3(.62, .77, 1.), vec3(1., .84, .62), look.y) * bright * air * uStars;
  vColor += vec3(1., .9, .66) * away * .5 * uStars;
  vGlow = written + away;
  gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * d, 1.)).xyww;
  gl_PointSize = uPixel * mix(1.5 + look.x * 3.1, 2.9 + look.x * 5.2, written) * (1. + away * .8);
  if (max(vColor.r, vColor.b) < .012) gl_Position = vec4(2., 2., 2., 1.);
}`;

const FRAGMENT = /* glsl */ `
varying vec3 vColor;
varying float vGlow;
void main() {
  float r = length(gl_PointCoord - .5) * 2.;
  float core = smoothstep(1., .1, r);
  gl_FragColor = vec4(vColor * (core * core * 1.5 + smoothstep(1., 0., r) * vGlow * .5), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** Draws the words with the page's own display face and reads back where the ink is. */
function inkOf(text: string): Ink {
  const height = 96;
  const canvas = document.createElement('canvas');
  const c = canvas.getContext('2d', { willReadFrequently: true });
  if (!c) return { width: 1, height: 1, inked: () => false };
  const font = `700 ${height * 0.7}px "Alegreya Sans", system-ui, sans-serif`;
  c.font = font;
  canvas.width = Math.ceil(c.measureText(text).width) + 12;
  canvas.height = height;
  c.font = font;
  c.textBaseline = 'middle';
  c.fillStyle = '#fff';
  c.fillText(text, 6, height / 2);
  const { data, width } = c.getImageData(0, 0, canvas.width, height);
  return { width, height, inked: (x, y) => data[(y * width + x) * 4 + 3] > 130 };
}

/** Anywhere on the dome, most of them where people look. */
function scattered(high: boolean, rand: () => number): Direction {
  const y = lerp(-0.85, 1, high ? lerp(0.45, 1, rand()) : rand());
  const a = rand() * TAU;
  const flat = Math.sqrt(1 - y * y);
  return [Math.cos(a) * flat, y, Math.sin(a) * flat];
}

/** Close to the plane of the galaxy, thinning out to both sides. */
function crowded(rand: () => number): Direction {
  const a = rand() * TAU;
  const off = (rand() + rand() + rand() - 1.5) * RIVER_WIDTH;
  const d = new Vector3().copy(RIVER_ACROSS).multiplyScalar(Math.cos(a)).addScaledVector(RIVER_ALONG, Math.sin(a)).addScaledVector(RIVER_POLE, off).normalize();
  return [d.x, d.y, d.z];
}

export class Stars {
  readonly points: Points<BufferGeometry, ShaderMaterial>;
  private readonly morph: IUniform<number> = { value: 1 };
  private readonly writing: IUniform<number> = { value: 0 };
  private readonly pixel: IUniform<number> = { value: 1 };
  private readonly words: BufferAttribute;
  private readonly past: BufferAttribute;
  /** The widest writing that still fits the screen, in radians. */
  widest = WIDEST;
  private shown: string | Drawing | null = null;

  constructor(env: Env) {
    const rand = seeded(1201);
    const position = new Float32Array(COUNT * 3);
    const look = new Float32Array(COUNT * 4);
    for (let i = 0; i < SCATTERED; i++) {
      position.set(scattered(i < SCATTERED * 0.78, rand), i * 3);
      look.set([0.1 + rand() ** 7 * 1.25 + rand() * 0.16, rand() ** 1.5, rand(), rand()], i * 4);
    }
    for (let i = SCATTERED; i < COUNT; i++) {
      position.set(crowded(rand), i * 3);
      look.set([0.14 + rand() ** 5 * 0.6, rand() ** 0.8, rand(), rand()], i * 4);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(position, 3));
    g.setAttribute('look', new BufferAttribute(look, 4));
    this.words = new BufferAttribute(new Float32Array(COUNT * 4), 4);
    this.past = new BufferAttribute(new Float32Array(COUNT * 4), 4);
    g.setAttribute('word', this.words);
    g.setAttribute('past', this.past);
    const material = new ShaderMaterial({ name: 'stars', vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthWrite: false, blending: AdditiveBlending });
    Object.assign(material.uniforms, env.uniforms, { uMorph: this.morph, uWriting: this.writing, uPixel: this.pixel });
    this.points = new Points(g, material);
    this.points.name = 'stars';
    this.points.frustumCulled = false;
    this.points.renderOrder = -9;
  }

  setPixelScale(scale: number): void {
    this.pixel.value = scale;
  }

  /** Sends the stars into new places, for words or for a drawing. Null lets them go home. Returns whether something new has begun. */
  write(what: string | Drawing | null): boolean {
    if (what === this.shown) return false;
    this.shown = what;
    (this.past.array as Float32Array).set(this.words.array as Float32Array);
    const target = this.words.array as Float32Array;
    target.fill(0);
    const isSomething = what !== null && what.length > 0;
    if (isSomething) {
      const spots = typeof what === 'string' ? this.spell(what) : starsAlong(what);
      // Shuffled, so neighbours in a letter come from all over the sky.
      const rand = seeded(spots.length * 31 + 5);
      const order = Array.from({ length: SCATTERED }, (_, i) => ({ i, k: rand() })).sort((a, b) => a.k - b.k);
      spots.forEach((d, n) => target.set([...d, 1], order[n].i * 4));
    }
    this.words.needsUpdate = true;
    this.past.needsUpdate = true;
    this.morph.value = 0;
    return isSomething;
  }

  private spell(text: string): readonly Direction[] {
    const ink = inkOf(text);
    const letters = text.replace(/\s/g, '').length;
    return layoutStars(scatterInk(ink, clamp(letters * PER_LETTER, 160, SCRIBES), 7), ink.width, ink.height, this.widest);
  }

  update(dt: number): void {
    this.morph.value = Math.min(1, this.morph.value + dt / MORPH_SECONDS);
    this.writing.value = damp(this.writing.value, this.shown?.length ? smoothstep(0.2, 0.9, this.morph.value) : 0, 1.4, dt);
  }
}
