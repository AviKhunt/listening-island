import { BufferAttribute, BufferGeometry, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, Points, type IUniform } from 'three';
import type { Env } from '../render/env';
import { paint, type Paint } from '../render/paint';
import { lerp, seeded, TAU } from '../shared/math';
import { heightAt, meadowAt, radiusAt } from '../world/shell';
import { glowMaterial } from './glow';

function meadowSpots(count: number, seed: number, reach: number): Float32Array {
  const rand = seeded(seed);
  const spots = new Float32Array(count * 4);
  for (let i = 0; i < count; ) {
    const x = lerp(-32, 32, rand());
    const z = lerp(-41, 40, rand());
    if (radiusAt(x, z) > reach || meadowAt(x, z) < 0.3) continue;
    spots.set([x, heightAt(x, z), z, rand()], i * 4);
    i++;
  }
  return spots;
}

/** Fireflies wandering low over the grass, each blinking to its own rhythm. */
export class Fireflies {
  readonly points: Points;
  private readonly amount: IUniform<number> = { value: 0 };
  private readonly pixel: IUniform<number> = { value: 1 };

  constructor(env: Env) {
    const count = 420;
    const home = meadowSpots(count, 91, 0.94);
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute('home', new BufferAttribute(home, 4));
    const vertex = /* glsl */ `
      attribute vec4 home; uniform float uAmount; uniform float uPixel; varying float vLight; varying float vLuck;
      void main() {
        float s = home.w, t = uTime * (.16 + s * .14) + s * 100.;
        vec3 at = home.xyz + vec3(sin(t) * 2.1 + sin(t * 2.3 + s * 9.) * .7, .5 + s * 1.5 + sin(t * 1.7) * .4, cos(t * .9 + 2.) * 2.1);
        float beat = fract(uTime * (.14 + s * .12) + s * 31.);
        vLight = smoothstep(0., .1, beat) * smoothstep(.62, .2, beat) * step(fract(s * 57.), uAmount);
        vLuck = s;
        vec4 view = viewMatrix * vec4(at, 1.);
        gl_Position = projectionMatrix * view;
        gl_PointSize = uPixel * clamp(300. / -view.z, 2.4, 46.) * step(.001, vLight);
      }`;
    const fragment = /* glsl */ `
      varying float vLight; varying float vLuck;
      void main() {
        float r = length(gl_PointCoord - .5) * 2.;
        vec3 tint = mix(vec3(.75, 1., .25), vec3(1., .82, .3), vLuck);
        gl_FragColor = vec4((tint * pow(max(1. - r, 0.), 2.6) * .8 + vec3(1., 1., .8) * smoothstep(.2, .04, r) * 1.7) * vLight, 1.);
        // finish
      }`;
    this.points = new Points(g, glowMaterial(env, 'fireflies', vertex, fragment, { uAmount: this.amount, uPixel: this.pixel }));
    this.points.frustumCulled = false;
    this.points.renderOrder = 7;
    this.points.visible = false;
  }

  setPixelScale(scale: number): void {
    this.pixel.value = scale;
  }

  set(amount: number): void {
    this.amount.value = amount;
    this.points.visible = amount > 0.01;
  }
}

const BUTTERFLIES = 64;

const BUTTERFLY: Paint = {
  name: 'butterflies',
  side: DoubleSide,
  unshadowed: true,
  vertexHead: 'attribute vec4 home; uniform float uAmount; varying float vHue; varying vec2 vWing;',
  vertex: /* glsl */ `
    float s = home.w, t = uTime * (.2 + s * .12) + s * 77.;
    vec3 path = vec3(sin(t) * 3.4 + sin(t * 2.7 + s * 8.) * .9, .75 + s * .9 + sin(t * 3.1) * .45, cos(t * .83 + 1.) * 3.4 + cos(t * 2.1) * .8);
    vec3 next = vec3(sin(t + .03) * 3.4 + sin((t + .03) * 2.7 + s * 8.) * .9, 0., cos((t + .03) * .83 + 1.) * 3.4 + cos((t + .03) * 2.1) * .8);
    vec2 way = normalize(next.xz - path.xz + .0001);
    float flap = sin(uTime * (13. + s * 6.) + s * 50.) * (.55 + .45 * sin(t * 5.)) * 1.05 + .3;
    vec3 wing = vec3(position.x * cos(flap), abs(position.x) * sin(flap), position.z);
    vec3 heart = home.xyz + path;
    // One that flutters right up to your nose should not fill the view.
    float size = (.14 + s * .07) * step(fract(s * 83.), uAmount) * smoothstep(.5, 1.5, distance(heart, cameraPosition));
    P = heart + vec3(way.y * wing.x + way.x * wing.z, wing.y, -way.x * wing.x + way.y * wing.z) * size;
    N = normalize(vec3(0., 1., 0.) + vec3(way.y, 0., -way.x) * sign(position.x) * -sin(flap));
    vHue = fract(s * 13.); vWing = position.xz;
  `,
  surfaceHead: /* glsl */ `
    varying float vHue; varying vec2 vWing;
    /** Above 0 inside a wing, falling to 0 at its edge. */
    float petal(vec2 p, vec2 middle, float lean, vec2 size) {
      p -= middle;
      p = vec2(p.x * cos(lean) + p.y * sin(lean), p.y * cos(lean) - p.x * sin(lean)) / size;
      return 1. - length(p) + p.x * .16 - .025 * cos(atan(p.y, p.x) * 13.);
    }
  `,
  surface: /* glsl */ `
    vec2 w = vec2(abs(vWing.x), vWing.y);
    float fore = petal(w, vec2(.5, .42), .72, vec2(.6, .34)), hind = petal(w, vec2(.37, -.3), -.75, vec2(.44, .33));
    float body = 1. - length((w - vec2(0., .06)) / vec2(.055, .46));
    if (max(max(fore, hind), body) < 0.) discard;
    float inside = fore > 0. ? fore : hind;
    vec2 root = w - vec2(.02, fore > 0. ? .1 : .02);
    float vein = smoothstep(.13, .03, abs(fract(atan(root.y, root.x) * 3.3 + .5) - .5)) * smoothstep(.12, .3, length(root));
    vec3 tint = vHue < .34 ? vec3(.98, .42, .04) : vHue < .67 ? vec3(.12, .42, .98) : vec3(.98, .84, .32);
    tint *= mix(1.15, .72, smoothstep(.2, .95, length(root)));
    float rim = smoothstep(.3, .16, inside);
    float pearls = smoothstep(.055, .03, abs(inside - .13)) * smoothstep(.2, .32, abs(fract(atan(root.y, root.x) * 6.6) - .5));
    s.albedo = mix(tint, vec3(.03, .025, .03), clamp(rim + vein * .75, 0., 1.));
    s.albedo = mix(s.albedo, vec3(1., .96, .85), pearls);
    if (body > 0.) s.albedo = vec3(.05, .04, .035);
    s.through = .7;
  `,
};

/** Two flat wings on a hinge. Their outline and veins are drawn by the surface. */
function wings(): InstancedBufferGeometry {
  const corners = [0, 0, -0.8, 1.05, 0, -0.8, 1.05, 0, 0.95, 0, 0, 0.95];
  const position = [...corners, ...corners.map((v, i) => (i % 3 === 0 ? -v : v))];
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(position.length), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
  g.setAttribute('home', new InstancedBufferAttribute(meadowSpots(BUTTERFLIES, 17, 0.85), 4));
  g.instanceCount = BUTTERFLIES;
  return g;
}

export class Butterflies {
  readonly mesh: Mesh;
  private readonly amount: IUniform<number> = { value: 0 };

  constructor(env: Env) {
    this.mesh = new Mesh(wings(), paint(env, { ...BUTTERFLY, uniforms: { uAmount: this.amount } }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  set(amount: number): void {
    this.amount.value = amount;
    this.mesh.visible = amount > 0.01;
  }
}

const LANTERNS = 130;

/** Paper lanterns rising past the island. Under the sea the same lights become jellyfish. */
export class Lanterns {
  readonly mesh: Mesh;
  private readonly amount: IUniform<number> = { value: 0 };

  constructor(env: Env) {
    const g = new InstancedBufferGeometry();
    const rings = 9;
    const sides = 14;
    const position: number[] = [];
    const index: number[] = [];
    for (let j = 0; j <= rings; j++) for (let i = 0; i <= sides; i++) {
      position.push((i / sides) * TAU, j / rings, 0);
      if (j === rings || i === sides) continue;
      const n = j * (sides + 1) + i;
      index.push(n, n + 1, n + sides + 1, n + 1, n + sides + 2, n + sides + 1);
    }
    // Tentacles: thin ribbons that stay folded away unless this is a jellyfish.
    for (let k = 0; k < 6; k++) for (let j = 0; j <= 8; j++) {
      const base = position.length / 3;
      position.push((k / 6) * TAU, j / 8, 1, (k / 6) * TAU, j / 8, -1);
      if (j < 8) index.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
    g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
    g.setIndex(index);
    const rand = seeded(303);
    const home = new Float32Array(LANTERNS * 4);
    for (let i = 0; i < LANTERNS; i++) {
      const a = rand() * TAU;
      const r = lerp(38, 170, rand() ** 1.3);
      home.set([Math.cos(a) * r, rand() * 90, Math.sin(a) * r * 1.1, rand()], i * 4);
    }
    g.setAttribute('home', new InstancedBufferAttribute(home, 4));
    g.instanceCount = LANTERNS;
    const vertex = /* glsl */ `
      attribute vec4 home; uniform float uAmount; varying float vHeight; varying float vLuck; varying float vLight; varying vec3 vWorld; varying float vThread;
      void main() {
        float s = home.w, sea = uRealm.y;
        float climb = mod(home.y + uTime * mix(1.15 + s * .7, .5, sea), 90.);
        vec3 at = vec3(home.x + sin(uTime * .16 + s * 40.) * 5., climb - 24., home.z + cos(uTime * .13 + s * 60.) * 5.);
        at.xz += uWind.xy * uWind.z * climb * .22 * (1. - sea);
        float shown = smoothstep(0., 9., climb) * smoothstep(90., 72., climb) * step(fract(s * 71.), uAmount);
        float a = position.x, h = position.y;
        float pulse = sin(uTime * 1.7 + s * 30.);
        float lantern = mix(.5, .72, smoothstep(0., .75, h)) * mix(1., .62, smoothstep(.82, 1., h));
        float bell = sqrt(max(0., 1. - pow(h, 2.4))) * (1. + pulse * .16 * (1. - h));
        float r = mix(lantern, bell, sea) * abs(1. - abs(position.z));
        vec3 local = vec3(cos(a) * r, h * mix(1.45, .95 - pulse * .12, sea), sin(a) * r);
        float sway = sin(uTime * .8 + s * 20.) * .12;
        local.x += local.y * sway;
        vThread = abs(position.z);
        if (vThread > .5) {
          float hang = position.y;
          local = vec3(cos(a) * .55, -hang * 3.4, sin(a) * .55) + vec3(sin(hang * 5. - uTime * 1.8 + a), 0., cos(hang * 4. - uTime * 1.5 + a)) * .3 * hang;
          local.x += position.z * .035 * (1. - hang * .7);
          local *= sea;
        }
        float size = (1.05 + s * .8) * shown;
        vWorld = at + local * size;
        vHeight = h; vLuck = s; vLight = .84 + .16 * sin(uTime * (3. + s * 4.) + s * 90.) * (1. - sea);
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.);
      }`;
    const fragment = /* glsl */ `
      varying float vHeight; varying float vLuck; varying float vLight; varying vec3 vWorld; varying float vThread;
      void main() {
        vec3 paper = mix(vec3(1.7, .74, .2), vec3(1., .26, .07), smoothstep(.05, .95, vHeight)) * vLight;
        paper *= .88 + .12 * sin(vHeight * 40.);
        vec3 jelly = mix(vec3(.3, .75, 1.), vec3(1., .45, .8), vLuck) * mix(.55, .25, vHeight) + vec3(.2, .3, .35) * smoothstep(.25, 0., vHeight);
        jelly = mix(jelly, jelly * .55, step(.5, vThread) * vHeight);
        vec3 c = mix(paper, jelly, uRealm.y);
        gl_FragColor = vec4(aerial(c, vWorld, cameraPosition), 1.);
        // finish
      }`;
    const material = glowMaterial(env, 'lanterns', vertex, fragment, { uAmount: this.amount });
    material.blending = 1;
    material.transparent = false;
    material.depthWrite = true;
    this.mesh = new Mesh(g, material);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  set(amount: number): void {
    this.amount.value = amount;
    this.mesh.visible = amount > 0.01;
  }
}
