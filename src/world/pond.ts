import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  Mesh,
  Quaternion,
  Vector3,
  Vector4,
} from 'three';
import type { Env } from '../render/env';
import { paint, type Paint } from '../render/paint';
import { lerp, seeded, TAU, wrapDelta } from '../shared/math';
import { heightAt, POND, pondRadiusAt, waterDepthAt, WATER_LEVEL } from './shell';
import { stones } from './stones';

const RIPPLES = 10;
const STONE_SEED = 505;

const WATER: Paint = {
  name: 'water',
  transparent: true,
  depthWrite: false,
  vertexHead: 'attribute float depth; varying float vDepth;',
  vertex: 'vDepth = depth;',
  surfaceHead: /* glsl */ `
    varying float vDepth;
    uniform vec4 uRipples[${RIPPLES}];
    uniform float uRain;
    vec2 ringSlope(vec2 p) {
      vec2 slope = vec2(0.);
      for (int i = 0; i < ${RIPPLES}; i++) {
        float age = uTime - uRipples[i].z;
        if (age < 0. || age > 5.) continue;
        vec2 away = p - uRipples[i].xy;
        float r = length(away);
        float front = r - age * 1.5;
        float wave = cos(front * 9.) * exp(-front * front * 3.5) * exp(-age * .9) * uRipples[i].w;
        slope += away / max(r, .05) * wave;
      }
      return slope;
    }
    vec2 rainSlope(vec2 p) {
      vec2 slope = vec2(0.);
      for (int k = 0; k < 2; k++) {
        vec2 q = p * (1.6 + float(k) * .9) + float(k) * 7.3;
        vec2 id = floor(q);
        vec3 h = vec3(hash22(id), hash12(id + 9.));
        float age = fract(uTime * (.9 + h.z * .5) + h.z * 9.);
        vec2 away = fract(q) - (.25 + .5 * h.xy);
        float front = length(away) - age * .42;
        slope += normalize(away + .001) * cos(front * 38.) * exp(-front * front * 420.) * (1. - age);
      }
      return slope * uRain;
    }
  `,
  surface: /* glsl */ `
    vec2 p = vWorld.xz;
    float ice = smoothstep(.35, .8, uSnow);
    float calm = 1. - ice;
    vec2 drift = vec2(noise2(p * 1.7 + uTime * .22) - noise2(p * 1.7 + vec2(3.1, 0.) - uTime * .2), noise2(p * 1.5 + vec2(9., uTime * .19)) - noise2(p * 1.5 + vec2(9., 2.7 - uTime * .23)));
    vec2 rings = ringSlope(p);
    vec2 slope = (drift * (.05 + uWind.z * .05) + rings * .34 + rainSlope(p) * .22) * calm;
    s.normal = normalize(vec3(-slope.x, 1., -slope.y));
    vec3 up = s.normal;
    float facing = clamp(dot(up, view), 0., 1.);
    float fresnel = .03 + .97 * pow(1. - facing, 5.);
    float deep = smoothstep(.05, 1.3, vDepth);
    vec3 shallows = vec3(.16, .33, .27), depths = vec3(.012, .07, .078);
    vec3 body = mix(shallows, depths, deep);
    vec3 r = reflect(-view, up); r.y = abs(r.y);
    vec3 mirror = skyBase(r);
    // Trees on the bank darken the reflection near the horizon.
    mirror = mix(meadowTint(p) * .12, mirror, smoothstep(.1, .34, r.y + (noise2(p * .9 + r.xz * 3.) - .5) * .16));
    float glint = pow(max(dot(up, normalize(uSunDir + view)), 0.), 900.) * 9.;
    // At night, disturbed water lights up from within.
    vec3 plankton = vec3(.06, .75, .66) * uGlow * (abs(rings.x) + abs(rings.y)) * 1.3;
    s.albedo = mix(body, vec3(.68, .8, .86) * (.86 + .14 * fbm2(p * 2.)), ice);
    s.emissive = mirror * fresnel * (1. - ice * .75) + uSunColor * glint * (1. - ice * .8) + plankton * calm;
    float edge = smoothstep(0., .13, vDepth);
    float foam = smoothstep(.16, .03, vDepth + (noise2(p * 5. + uTime * .3) - .5) * .09);
    s.albedo = mix(s.albedo, vec3(.75, .8, .74), foam * .28 * calm);
    s.alpha = mix(mix(.36, .9, deep), .96, max(ice, fresnel)) * edge;
    s.wrap = .5;
  `,
};

function waterGeometry(): BufferGeometry {
  const rings = 40;
  const spokes = 96;
  const position: number[] = [];
  const depth: number[] = [];
  const index: number[] = [];
  for (let r = 0; r <= rings; r++) {
    for (let s = 0; s <= spokes; s++) {
      const a = (s / spokes) * TAU;
      const k = (r / rings) * 1.12;
      const x = POND.x + Math.cos(a) * POND.rx * k;
      const z = POND.z + Math.sin(a) * POND.rz * k;
      position.push(x, WATER_LEVEL, z);
      depth.push(waterDepthAt(x, z));
      if (r < rings && s < spokes) {
        const i = r * (spokes + 1) + s;
        const n = i + spokes + 1;
        index.push(i, i + 1, n, i + 1, n + 1, n);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(position.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  g.setAttribute('depth', new BufferAttribute(new Float32Array(depth), 1));
  g.setIndex(index);
  return g;
}

const PAD: Paint = {
  name: 'lily pads',
  side: DoubleSide,
  surfaceHead: 'varying float vHue;',
  vertexHead: 'attribute float hue; varying float vHue;',
  vertex: /* glsl */ `
    vHue = hue;
    float awake = 1. - smoothstep(.3, .7, uSnow);
    vec3 heart = (instanceMatrix * vec4(0., 0., 0., 1.)).xyz;
    P = mix(heart, P, awake);
    P.y += sin(uTime * 1.1 + heart.x * 2. + heart.z) * .012;
  `,
  surface: /* glsl */ `
    float r = length(vLocal.xz);
    float vein = smoothstep(.06, 0., abs(fract(atan(vLocal.z, vLocal.x) / 6.2832 * 13.) - .5) * r);
    vec3 leaf = mix(vec3(.07, .2, .06), vec3(.2, .36, .1), vHue) * (.85 + .3 * r);
    s.albedo = vHue > 1.5 ? mix(vec3(.95, .55, .66), vec3(1., .92, .9), smoothstep(.2, 1., r)) : mix(leaf, leaf * 1.5, vein * .5);
    s.gloss = vHue > 1.5 ? .1 : .4;
    s.through = vHue > 1.5 ? .7 : .1;
    s.emissive = vHue > 1.5 ? vec3(.9, .4, .5) * uGlow * .12 : vec3(0.);
  `,
};

function padGeometry(): BufferGeometry {
  const n = 22;
  const position = [0, 0.02, 0];
  const index: number[] = [];
  for (let i = 0; i <= n; i++) {
    const a = 0.2 + (i / n) * (TAU - 0.4);
    position.push(Math.cos(a), 0.035 + 0.02 * Math.sin(a * 5), Math.sin(a));
    if (i < n) index.push(0, i + 2, i + 1);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

function lotusGeometry(): BufferGeometry {
  const position: number[] = [];
  const index: number[] = [];
  [[0.95, 0.24, 8, 0], [0.72, 0.5, 8, 0.39], [0.42, 0.68, 6, 0.1]].forEach(([reach, lift, count, phase]) => {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU + phase;
      const at = (r: number, off: number, y: number) => position.push(Math.cos(a + off) * r, y, Math.sin(a + off) * r);
      const b = position.length / 3;
      at(0.06, 0, 0.06);
      at(reach * 0.62, -0.32, lift * 0.55);
      at(reach, 0, lift);
      at(reach * 0.62, 0.32, lift * 0.55);
      index.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

const KOI: Paint = {
  name: 'koi',
  side: DoubleSide,
  vertexHead: 'attribute vec4 swim; varying vec4 vSwim; attribute float fin; varying float vFin;',
  vertex: /* glsl */ `
    // The body follows a wave that grows towards the tail.
    vec3 q = position;
    float back = clamp(.5 - q.z, 0., 1.4);
    q.x += sin(uTime * swim.x + swim.y - back * 3.6) * back * back * .17;
    P = (instanceMatrix * vec4(q, 1.)).xyz;
    vSwim = swim; vFin = fin;
  `,
  surfaceHead: 'varying vec4 vSwim; varying float vFin;',
  surface: /* glsl */ `
    vec3 q = vLocal + vec3(0., 0., vSwim.y * 7.);
    float patch_ = smoothstep(.47, .54, fbm3(q * vec3(4., 3., 3.2)));
    float ink = smoothstep(.62, .66, fbm3(q * 5. + 20.)) * step(.5, vSwim.z);
    vec3 orange = mix(vec3(.92, .2, .03), vec3(.95, .55, .08), vSwim.w);
    vec3 skin = mix(vec3(.9, .86, .78), orange, patch_);
    skin = mix(skin, vec3(.03, .03, .04), ink);
    if (vSwim.z > .86) skin = mix(vec3(.85, .55, .1), vec3(1., .8, .3), patch_);
    float eye = smoothstep(.055, .045, length(vec3(abs(vLocal.x) - .085, vLocal.y - .035, vLocal.z - .36)));
    s.albedo = mix(skin * (vFin > .5 ? .85 : 1.), vec3(.01), eye);
    s.through = vFin > .5 ? .6 : .1;
    s.gloss = .5;
    s.emissive = skin * uGlow * .07;
  `,
};

function koiGeometry(): BufferGeometry {
  const rings = 16;
  const sides = 10;
  const position: number[] = [];
  const fin: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const z = 0.5 - t * 0.98;
    const girth = Math.sin(Math.PI * Math.min(1, t * 1.02) ** 0.62) ** 0.85 * (1 - t * 0.32) + 0.02;
    for (let s = 0; s <= sides; s++) {
      const a = (s / sides) * TAU;
      position.push(Math.cos(a) * girth * 0.115, Math.sin(a) * girth * 0.145, z);
      fin.push(0);
      if (i < rings && s < sides) {
        const b = i * (sides + 1) + s;
        const n = b + sides + 1;
        index.push(b, n, b + 1, b + 1, n, n + 1);
      }
    }
  }
  const sheet = (points: readonly (readonly [number, number, number])[]) => {
    const b = position.length / 3;
    points.forEach((p) => {
      position.push(...p);
      fin.push(1);
    });
    for (let i = 1; i < points.length - 1; i++) index.push(b, b + i, b + i + 1);
  };
  sheet([[0, 0, -0.44], [0, 0.17, -0.74], [0, 0.1, -0.68], [0, 0, -0.6], [0, -0.09, -0.68], [0, -0.15, -0.74]]);
  sheet([[0, 0.1, 0.14], [0, 0.24, -0.02], [0, 0.17, -0.2], [0, 0.09, -0.24]]);
  sheet([[0.09, -0.05, 0.2], [0.27, -0.09, 0.07], [0.2, -0.08, -0.02], [0.09, -0.06, 0.08]]);
  sheet([[-0.09, -0.05, 0.2], [-0.27, -0.09, 0.07], [-0.2, -0.08, -0.02], [-0.09, -0.06, 0.08]]);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  g.setAttribute('fin', new BufferAttribute(new Float32Array(fin), 1));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

interface Fish {
  x: number;
  z: number;
  heading: number;
  speed: number;
  phase: number;
  readonly depth: number;
  readonly size: number;
}

const FISH = 11;

/** The pond: water, stones, lilies and a shoal of koi that comes to see who is there. */
export class Pond {
  readonly group = new Group();
  private readonly ripples = Array.from({ length: RIPPLES }, () => new Vector4(0, 0, -99, 0));
  private readonly rain = { value: 0 };
  private nextRipple = 0;
  private readonly fish: Fish[];
  private readonly koi: InstancedMesh;

  /** `share` of the triangles in its stones, 0..1. */
  constructor(private readonly env: Env, share: number) {
    this.group.name = 'pond';
    const rand = seeded(505);
    const water = new Mesh(waterGeometry(), paint(env, { ...WATER, uniforms: { uRipples: { value: this.ripples }, uRain: this.rain } }));
    water.renderOrder = 2;
    water.receiveShadow = true;
    this.group.add(water, stones(env, seeded(STONE_SEED), share), ...this.lilies(rand));
    this.fish = Array.from({ length: FISH }, () => ({
      x: POND.x + (rand() - 0.5) * 7, z: POND.z + (rand() - 0.5) * 5, heading: rand() * TAU,
      speed: lerp(0.3, 0.6, rand()), phase: rand() * 9, depth: lerp(0.22, 0.6, rand()), size: lerp(0.62, 1.1, rand()),
    }));
    this.koi = this.school(rand);
    this.group.add(this.koi);
  }

  private lilies(rand: () => number): InstancedMesh[] {
    const place = (shape: BufferGeometry, count: number, size: readonly [number, number], flower: boolean): InstancedMesh => {
      const mesh = new InstancedMesh(shape, paint(this.env, PAD), count);
      const hue = new Float32Array(count);
      for (let i = 0; i < count; i++) {
        const a = lerp(-0.6, 2.4, rand());
        const k = lerp(0.42, 0.86, Math.sqrt(rand()));
        const s = lerp(size[0], size[1], rand());
        mesh.setMatrixAt(i, new Matrix4().compose(
          new Vector3(POND.x + Math.cos(a) * POND.rx * k, WATER_LEVEL + (flower ? 0.03 : 0), POND.z + Math.sin(a) * POND.rz * k),
          new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), rand() * TAU),
          new Vector3(s, s, s),
        ));
        hue[i] = flower ? 2 : rand();
      }
      shape.setAttribute('hue', new InstancedBufferAttribute(hue, 1));
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      return mesh;
    };
    return [place(padGeometry(), 34, [0.22, 0.5], false), place(lotusGeometry(), 7, [0.2, 0.32], true)];
  }

  private school(rand: () => number): InstancedMesh {
    const shape = koiGeometry();
    const swim = Float32Array.from({ length: FISH * 4 }, (_, i) => (i % 4 === 0 ? lerp(4.5, 7, rand()) : i % 4 === 1 ? rand() * 9 : rand()));
    shape.setAttribute('swim', new InstancedBufferAttribute(swim, 4));
    const mesh = new InstancedMesh(shape, paint(this.env, KOI), FISH);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    return mesh;
  }

  /** Drops a ripple if the spot is on the water. Returns whether it was. */
  touch(x: number, z: number, strength = 1): boolean {
    if (waterDepthAt(x, z) <= 0) return false;
    this.ripples[this.nextRipple].set(x, z, this.env.uniforms.uTime.value, strength);
    this.nextRipple = (this.nextRipple + 1) % RIPPLES;
    return true;
  }

  update(dt: number, visitor: Vector3, rain: number): void {
    this.rain.value = rain;
    const curious = Math.hypot(visitor.x - POND.x, visitor.z - POND.z) < 11;
    const m = new Matrix4();
    const turn = new Quaternion();
    const up = new Vector3(0, 1, 0);
    const still = this.env.uniforms.uSnow.value > 0.6 ? 0.35 : 1;
    this.fish.forEach((f, i) => {
      f.phase += dt;
      const wander = Math.sin(f.phase * 0.5 + i * 2.1) * 0.7 + Math.sin(f.phase * 0.23 + i) * 0.5;
      const edge = pondRadiusAt(f.x + Math.sin(f.heading) * 0.9, f.z + Math.cos(f.heading) * 0.9);
      const home = Math.atan2(POND.x - f.x, POND.z - f.z);
      let steer = wander * 0.6;
      if (edge > 0.7) steer += wrapDelta(f.heading, home, TAU) * (edge - 0.55) * 5;
      else if (curious && i < 7) steer += wrapDelta(f.heading, Math.atan2(visitor.x - f.x, visitor.z - f.z), TAU) * 0.55;
      f.heading += steer * dt;
      f.x += Math.sin(f.heading) * f.speed * still * dt;
      f.z += Math.cos(f.heading) * f.speed * still * dt;
      const floor = heightAt(f.x, f.z) + 0.16;
      m.compose(
        new Vector3(f.x, Math.max(floor, WATER_LEVEL - f.depth), f.z),
        turn.setFromAxisAngle(up, f.heading),
        new Vector3(f.size, f.size, f.size),
      );
      this.koi.setMatrixAt(i, m);
    });
    this.koi.instanceMatrix.needsUpdate = true;
  }
}
