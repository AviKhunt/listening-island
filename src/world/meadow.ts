import { BufferAttribute, BufferGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, Sphere, Vector3 } from 'three';
import type { Env } from '../render/env';
import { paint, type Paint } from '../render/paint';
import { fbm2, lerp, seeded, TAU } from '../shared/math';
import { halfWidthAt, heightAt, meadowAt, normalAt, RIM } from './shell';

const CELL = 11;

const BLADE: Paint = {
  name: 'grass',
  side: DoubleSide,
  vertexHead: /* glsl */ `
    attribute vec4 spot;    // xyz root, w yaw
    attribute vec4 kind;    // height, width, lean, luck
    attribute vec3 slope;   // normal of the ground it grows from
    varying float vTip;
    varying float vLuck;
    varying float vGust;
    varying vec2 vRoot;
  `,
  vertex: /* glsl */ `
    float t = position.y;
    vec3 root = spot.xyz;
    vec2 facing = vec2(cos(spot.w), sin(spot.w));
    float away = length(cameraPosition - root);
    float tall = kind.x * bySeasonGrass(vec4(.92, 1., .95, .62)) * (1. - uSnow * .45);
    // Distant blades grow wider, so fewer of them can cover the same ground.
    float wide = kind.y * (1. + min(away * .028, 2.6));
    vec3 side = vec3(facing.y, 0., -facing.x);
    vec3 toEye = normalize(cameraPosition - root);
    side = normalize(mix(side, normalize(vec3(toEye.z, 0., -toEye.x)), .45));
    float wind = gust(root.xz);
    float shiver = sin(uTime * (3.4 + kind.w * 2.) + kind.w * 30. + root.x) * .06;
    vec2 push = uWind.xy * uWind.z * (.16 + wind * .95) + facing * (kind.z + shiver * uWind.z);
    // Blades part around whoever is walking through them.
    vec2 apart = root.xz - uVisitor.xz;
    float near = smoothstep(1.15, .15, length(apart));
    push += normalize(apart + .001) * near * 1.1;
    float bend = t * t;
    P = root + side * position.x * wide * (1. - t * t * .86);
    P.y += tall * t * (1. - bend * dot(push, push) * .26) * (1. - near * .5 * t);
    P.xz += push * bend * tall * .78;
    N = normalize(slope + side * position.x * 1.1 - vec3(push.x, 0., push.y) * .16 * t);
    vTip = t; vLuck = kind.w; vGust = wind; vRoot = root.xz;
  `,
  surfaceHead: 'varying float vTip; varying float vLuck; varying float vGust; varying vec2 vRoot;',
  surface: /* glsl */ `
    vec3 root = meadowTint(vRoot);
    vec3 tip = root * bySeason(vec3(1.75, 1.6, 1.5), vec3(1.7, 1.55, 1.35), vec3(1.6, 1.5, 1.3), vec3(1.5)) + bySeason(vec3(.03, .035, 0.), vec3(.025, .03, 0.), vec3(.05, .025, 0.), vec3(.03));
    vec3 blade = mix(root * .42, tip, smoothstep(0., .95, vTip));
    blade *= .82 + .36 * vLuck;
    blade += tip * vGust * vTip * .3;
    s.albedo = mix(blade, vec3(.86, .92, .98), uSnow * smoothstep(.12, .7, vTip + vLuck * .3) * .9);
    s.normal = normalize(vNormalW);
    s.ao = mix(.38, 1., vTip);
    s.through = .5 * vTip;
    s.gloss = uWet * .25 * vTip;
    s.wrap = .42;
  `,
};

const GRASS_SEASON = 'float bySeasonGrass(vec4 v) { return dot(v, uSeason); }';

const FLOWER: Paint = {
  name: 'flowers',
  side: DoubleSide,
  vertexHead: /* glsl */ `
    attribute vec4 spot;
    attribute vec4 kind;    // height, size, colour, luck
    attribute float petal;  // 0 stem, 1 petal, 2 heart
    varying float vPart;
    varying vec2 vKind;
    varying float vOut;
  `,
  vertex: /* glsl */ `
    float awake = dot(uSeason, vec4(1., .8, .3, 0.));
    float open = smoothstep(kind.w, kind.w + .15, awake * 1.15) * (1. - uSnow);
    vec3 root = spot.xyz;
    float c = cos(spot.w), k = sin(spot.w);
    float wind = gust(root.xz);
    vec2 push = uWind.xy * uWind.z * (.12 + wind * .7) + sin(uTime * 2.6 + kind.w * 40.) * .03;
    vec2 apart = root.xz - uVisitor.xz;
    push += normalize(apart + .001) * smoothstep(1.1, .2, length(apart)) * .8;
    float t = petal < .5 ? position.y : 1.;
    vec3 local = petal < .5 ? vec3(position.x * .012, 0., position.z * .012) : position * kind.y * open;
    local.xz = mat2(c, k, -k, c) * local.xz;
    P = root + local + vec3(0., kind.x * open * t, 0.);
    P.xz += push * t * t * kind.x * .8;
    N = petal < .5 ? vec3(0., 1., 0.) : normalize(vec3(normal.x, normal.y + .6, normal.z));
    vPart = petal; vKind = kind.zw; vOut = length(position.xz);
  `,
  surfaceHead: 'varying float vPart; varying vec2 vKind; varying float vOut;',
  surface: /* glsl */ `
    vec3 petals = vKind.x < .3 ? vec3(.95, .93, .86) : vKind.x < .52 ? vec3(.93, .72, .13) : vKind.x < .74 ? vec3(.9, .33, .24) : vec3(.3, .42, .86);
    petals = mix(petals * .62, petals, smoothstep(.1, .9, vOut)) * (.85 + vKind.y * .3);
    s.albedo = vPart < .5 ? vec3(.12, .25, .06) : vPart < 1.5 ? petals : vec3(.8, .5, .1);
    s.through = vPart > .5 ? .6 : .2;
    s.wrap = .5;
    s.emissive = petals * uGlow * .05 * step(.5, vPart);
  `,
};

export function bladeGeometry(): BufferGeometry {
  const levels = [0, 0.32, 0.66];
  const position: number[] = [];
  levels.forEach((y) => position.push(-0.5, y, 0, 0.5, y, 0));
  position.push(0, 1, 0);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(position.length).map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6]);
  return g;
}

function flowerGeometry(): BufferGeometry {
  const position: number[] = [-1, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, -1, 0, 0, 1, 0, 1, 0];
  const petal: number[] = [0, 0, 0, 0, 0, 0];
  const index = [0, 1, 2, 3, 4, 5];
  const PETALS = 6;
  for (let i = 0; i < PETALS; i++) {
    const a = (i / PETALS) * TAU;
    const at = (r: number, off: number, y: number) => [Math.cos(a + off) * r, y, Math.sin(a + off) * r];
    const base = position.length / 3;
    position.push(...at(0.08, 0, 0.02), ...at(0.68, -0.44, 0.17), ...at(1, 0, 0.12), ...at(0.68, 0.44, 0.17));
    petal.push(1, 1, 1, 1);
    index.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  const heart = position.length / 3;
  position.push(0, 0.14, 0);
  petal.push(2);
  for (let i = 0; i <= 6; i++) {
    position.push(Math.cos((i / 6) * TAU) * 0.24, 0.07, Math.sin((i / 6) * TAU) * 0.24);
    petal.push(2);
    if (i < 6) index.push(heart, heart + 2 + i, heart + 1 + i);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.setAttribute('petal', new BufferAttribute(new Float32Array(petal), 1));
  g.setAttribute('uv', new BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

interface Bed {
  readonly spot: number[];
  readonly kind: number[];
  readonly slope: number[];
}

const emptyBed = (): Bed => ({ spot: [], kind: [], slope: [] });

function instanced(shape: BufferGeometry, bed: Bed): InstancedBufferGeometry {
  const g = new InstancedBufferGeometry();
  g.index = shape.index;
  Object.entries(shape.attributes).forEach(([name, attribute]) => g.setAttribute(name, attribute));
  g.setAttribute('spot', new InstancedBufferAttribute(new Float32Array(bed.spot), 4));
  g.setAttribute('kind', new InstancedBufferAttribute(new Float32Array(bed.kind), 4));
  if (bed.slope.length) g.setAttribute('slope', new InstancedBufferAttribute(new Float32Array(bed.slope), 3));
  g.instanceCount = bed.spot.length / 4;
  return g;
}

function boundsOf(spot: readonly number[]): Sphere {
  const points: Vector3[] = [];
  for (let i = 0; i < spot.length; i += 4) points.push(new Vector3(spot[i], spot[i + 1] + 0.4, spot[i + 2]));
  const sphere = new Sphere().setFromPoints(points);
  sphere.radius += 1;
  return sphere;
}

interface Patch {
  readonly mesh: Mesh<InstancedBufferGeometry>;
  readonly centre: Vector3;
  readonly count: number;
}

export interface Obstacle {
  readonly x: number;
  readonly z: number;
  readonly radius: number;
}

/** Grass and wild flowers, split into patches so only nearby ground pays for full detail. */
export class Meadow {
  readonly group = new Group();
  private readonly patches: Patch[];

  constructor(env: Env, trunks: readonly Obstacle[], private readonly bladesPerMetre: number) {
    this.group.name = 'meadow';
    const rand = seeded(1312);
    const clear = (x: number, z: number) => trunks.every((t) => Math.hypot(t.x - x, t.z - z) > t.radius);
    const grass = paint(env, { ...BLADE, vertexHead: `${GRASS_SEASON}\n${BLADE.vertexHead}` });
    const blade = bladeGeometry();
    const beds = new Map<string, Bed>();
    const flowers = emptyBed();
    const total = Math.round(Math.PI * RIM.x * RIM.z * bladesPerMetre);
    for (let i = 0; i < total; i++) {
      const r = Math.sqrt(rand());
      const a = rand() * TAU;
      const z = Math.sin(a) * r * RIM.z;
      const x = Math.cos(a) * r * halfWidthAt(z);
      const lush = meadowAt(x, z);
      if (rand() > lush || !clear(x, z)) continue;
      const key = `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;
      const bed = beds.get(key) ?? emptyBed();
      beds.set(key, bed);
      const y = heightAt(x, z);
      const clump = fbm2(x * 0.32 + 9, z * 0.32, 3);
      bed.spot.push(x, y - 0.03, z, rand() * TAU);
      bed.kind.push(lerp(0.2, 0.44, rand()) * lerp(0.62, 1.5, clump) * lerp(0.6, 1, lush), lerp(0.03, 0.055, rand()), (rand() - 0.5) * 0.7, rand());
      bed.slope.push(...normalAt(x, z, 0.4));
      const drift = fbm2(x * 0.16 + 70, z * 0.16 + 5, 3);
      if (rand() < 0.055 * Math.max(0, drift - 0.4) * 8 && lush > 0.75) {
        const colour = fbm2(x * 0.1 + 200, z * 0.1, 2) * 1.5 - 0.25 + (rand() - 0.5) * 0.3;
        flowers.spot.push(x, y - 0.02, z, rand() * TAU);
        flowers.kind.push(lerp(0.22, 0.48, rand()), lerp(0.07, 0.135, rand()), Math.min(0.99, Math.max(0, colour)), rand());
      }
    }
    this.patches = [...beds.values()].map((bed) => {
      const geometry = instanced(blade, bed);
      geometry.boundingSphere = boundsOf(bed.spot);
      const mesh = new Mesh(geometry, grass);
      mesh.receiveShadow = true;
      this.group.add(mesh);
      return { mesh, centre: geometry.boundingSphere.center, count: geometry.instanceCount };
    });
    const bloom = new Mesh(instanced(flowerGeometry(), flowers), paint(env, FLOWER));
    bloom.frustumCulled = false;
    bloom.receiveShadow = true;
    this.group.add(bloom);
  }

  get density(): number {
    return this.bladesPerMetre;
  }

  /** Thins far patches. Blades were scattered at random, so any first N of them look even. */
  update(eye: Vector3, detail: number): void {
    for (const { mesh, centre, count } of this.patches) {
      const away = Math.max(0, eye.distanceTo(centre) - CELL);
      mesh.geometry.instanceCount = Math.ceil(count * Math.min(1, detail * Math.max(0.24, 1.12 - away * 0.017)));
    }
  }
}
