import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  LinearMipmapLinearFilter,
  Matrix4,
  Mesh,
  PlaneGeometry,
  Quaternion,
  SRGBColorSpace,
  Vector3,
  type IUniform,
} from 'three';
import type { Env } from '../render/env';
import { paint, paintShadow, type Paint } from '../render/paint';
import { clamp, lerp, seeded, TAU } from '../shared/math';
import { growTree, thinned, type Limb, type Tree, type TreeShape } from './botany';
import { heightAt, HILL, meadowAt, radiusAt, type Spot } from './shell';

const UP = new Vector3(0, 1, 0);

/** How each kind of tree dresses for the seasons. */
export const enum Kind {
  Broadleaf = 0,
  Blossom = 1,
  Evergreen = 2,
}

interface Planting {
  readonly at: Vector3;
  readonly yaw: number;
  readonly scale: number;
  readonly kind: Kind;
  readonly tree: Tree;
}

const ELDER: TreeShape = {
  trunkHeight: 7.5, trunkRadius: 1.35, crown: [11.5, 5.6, 10.5], crownLift: 13, clusters: 96,
  clusterRadius: 2.1, tuftsPerCluster: 40, tuftSize: 1.75, lean: 1.4,
};
const ROUND: TreeShape = {
  trunkHeight: 2.8, trunkRadius: 0.27, crown: [2.7, 2.1, 2.7], crownLift: 4.6, clusters: 20,
  clusterRadius: 0.95, tuftsPerCluster: 24, tuftSize: 1.02, lean: 0.4,
};
const TALL: TreeShape = {
  trunkHeight: 4.6, trunkRadius: 0.3, crown: [2.2, 3.1, 2.2], crownLift: 6.6, clusters: 24,
  clusterRadius: 0.95, tuftsPerCluster: 22, tuftSize: 1.02, lean: 0.5,
};
const SPREADING: TreeShape = {
  trunkHeight: 2.1, trunkRadius: 0.3, crown: [3.5, 1.6, 3.3], crownLift: 3.9, clusters: 22,
  clusterRadius: 0.95, tuftsPerCluster: 26, tuftSize: 0.98, lean: 1.1,
};
const SPIRE: TreeShape = {
  trunkHeight: 6.4, trunkRadius: 0.24, crown: [1.25, 3.9, 1.25], crownLift: 5.2, clusters: 26,
  clusterRadius: 0.72, tuftsPerCluster: 20, tuftSize: 0.8, lean: 0.1,
};

function limbGeometry(limbs: readonly Limb[], flare: number): BufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (const { points, radii } of limbs) {
    const sides = radii[0] > 0.6 ? 18 : radii[0] > 0.16 ? 9 : radii[0] > 0.05 ? 5 : 3;
    const side = new Vector3(1, 0, 0);
    let along = 0;
    points.forEach((p, i) => {
      const ahead = points[Math.min(i + 1, points.length - 1)].clone().sub(points[Math.max(i - 1, 0)]).normalize();
      side.addScaledVector(ahead, -side.dot(ahead)).normalize();
      const across = new Vector3().crossVectors(ahead, side);
      if (i > 0) along += p.distanceTo(points[i - 1]);
      const base = position.length / 3;
      for (let s = 0; s <= sides; s++) {
        const a = (s / sides) * TAU;
        const out = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(across, Math.sin(a));
        // Roots splay at the foot of the trunk.
        const foot = flare * Math.exp(-p.y * 1.5) * (1 + 0.55 * Math.sin(a * 5 + 1.3)) * (radii[0] === radii[i] || i < 3 ? 1 : 0);
        const r = radii[i] * (1 + foot);
        position.push(p.x + out.x * r, p.y + out.y * r, p.z + out.z * r);
        normal.push(out.x, out.y, out.z);
        uv.push(s / sides, along);
        if (i < points.length - 1 && s < sides) {
          const b = base + s;
          const n = b + sides + 1;
          index.push(b, b + 1, n, b + 1, n + 1, n);
        }
      }
    });
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  geometry.setIndex(index);
  return geometry;
}

/** A spray of leaves, drawn once. r: shade, g: how far along the leaf, a: shape. */
function leafTexture(): CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d');
  if (!c) throw new Error('This browser cannot draw to a 2D canvas.');
  const rand = seeded(41);
  c.translate(size / 2, size / 2);
  for (let i = 0; i < 74; i++) {
    const a = rand() * TAU;
    const out = Math.sqrt(rand()) * size * 0.35;
    const length = size * lerp(0.1, 0.165, rand());
    const width = length * lerp(0.32, 0.45, rand());
    c.save();
    c.rotate(a);
    c.translate(out, 0);
    c.rotate((rand() - 0.5) * 1.9);
    const shade = Math.round(lerp(96, 255, rand()));
    const fill = c.createLinearGradient(-length / 2, 0, length / 2, 0);
    fill.addColorStop(0, `rgb(${Math.round(shade * 0.62)},30,0)`);
    fill.addColorStop(1, `rgb(${shade},240,0)`);
    c.fillStyle = fill;
    c.beginPath();
    c.moveTo(-length / 2, 0);
    c.quadraticCurveTo(-length * 0.05, -width, length / 2, 0);
    c.quadraticCurveTo(-length * 0.05, width, -length / 2, 0);
    c.fill();
    c.restore();
  }
  const texture = new CanvasTexture(canvas);
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = 4;
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

const BARK: Paint = {
  name: 'bark',
  vertexHead: 'uniform float uGrow;',
  vertex: 'P *= uGrow;',
  vertexWorld: /* glsl */ `
    float lift = max(0., P.y - 1.);
    W.xz += uWind.xy * uWind.z * sin(uTime * .7 + W.x * .15 + W.z * .1) * lift * lift * .0011;
  `,
  surface: /* glsl */ `
    float ridge = fbm2(vec2(vUv2.x * 22., vUv2.y * 1.5));
    float crack = smoothstep(.35, .6, ridge);
    vec3 bark = mix(vec3(.12, .092, .068), vec3(.24, .188, .138), crack) * (.8 + .4 * noise2(vec2(vUv2.x * 9., vUv2.y * 3.)));
    float moss = smoothstep(.42, .75, fbm3(vWorld * .9) + normalize(vNormalW).y * .35 - (vLocal.y - 2.5) * .05);
    s.albedo = mix(bark, meadowTint(vWorld.xz) * .7, moss * .75);
    float cover = uSnow * smoothstep(.15, .55, normalize(vNormalW).y + (ridge - .5) * .4);
    s.albedo = mix(s.albedo, vec3(.84, .9, .97), cover);
    s.normal = normalize(s.normal + (ridge - .5) * vec3(.7, 0., .7));
    s.ao = mix(.6, 1., crack);
    s.gloss = uWet * .3;
  `,
};

const LEAVES: Paint = {
  name: 'leaves',
  side: DoubleSide,
  vertexHead: /* glsl */ `
    attribute vec3 at;
    attribute vec4 turn;
    attribute vec4 round;   // xyz soft normal, w light
    attribute vec4 look;    // size, luck, kind, height above ground
    varying vec4 vLook;
    varying float vLight;
    uniform float uGrow;
    vec3 spun(vec3 v, vec4 q) { return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
  `,
  vertex: /* glsl */ `
    float luck = look.y;
    float full = look.z < .5 ? bySeasonAmount(vec4(.86, 1., .82, .05)) : look.z < 1.5 ? bySeasonAmount(vec4(1., .95, .75, .03)) : 1.;
    float open = smoothstep(luck, luck + .12, full * 1.13);
    vec3 toEye = normalize(transpose(mat3(modelMatrix)) * (cameraPosition - (modelMatrix * vec4(at * uGrow, 1.)).xyz));
    vec3 across = normalize(cross(vec3(0., 1., 0.), toEye) + vec3(.0001, 0., 0.));
    vec3 rise = cross(toEye, across);
    float spin = turn.z * 6.283 + luck * 9.;
    vec2 card = mat2(cos(spin), sin(spin), -sin(spin), cos(spin)) * position.xy * look.x * open;
    // Mostly facing the viewer, with a little of its own tilt to keep the crown from looking flat.
    vec3 corner = mix(across * card.x + rise * card.y, spun(vec3(card, 0.), turn), .24);
    P = (at + corner) * uGrow;
    N = normalize(round.xyz + spun(vec3(0., 0., 1.), turn) * .22);
    vLook = look;
    vLight = round.w;
  `,
  vertexWorld: /* glsl */ `
    float lift = max(0., look.w);
    float sway = sin(uTime * .7 + W.x * .15 + W.z * .1);
    W.xz += uWind.xy * uWind.z * sway * lift * lift * .0011;
    float flutter = sin(uTime * (2.2 + look.y * 2.) + look.y * 40. + W.x * .6);
    W += (vec3(uWind.x, .35, uWind.y) * .5 + corner * .06) * flutter * .085 * uWind.z * (.4 + gust(W.xz) * 1.6);
  `,
  surfaceHead: 'varying vec4 vLook; varying float vLight; uniform sampler2D uLeaf;',
  surface: /* glsl */ `
    // cutout
    vec4 leaf = texture2D(uLeaf, vUv2);
    vec2 texel = vUv2 * 256.;
    float blur_ = max(0., .5 * log2(max(dot(dFdx(texel), dFdx(texel)), dot(dFdy(texel), dFdy(texel)))));
    if (leaf.a * (1. + blur_ * .3) < .42) discard;
    // end cutout
    float luck = vLook.y, kind = vLook.z;
    vec3 summer = mix(vec3(.05, .15, .028), vec3(.2, .37, .06), luck);
    vec3 spring = mix(vec3(.13, .29, .05), vec3(.36, .52, .12), luck);
    vec3 fire = mix(vec3(.5, .1, .02), mix(vec3(.72, .28, .03), vec3(.78, .52, .08), fract(luck * 7.)), fract(luck * 3.));
    vec3 bare = vec3(.2, .14, .08);
    if (kind > .5 && kind < 1.5) {
      spring = mix(vec3(.82, .36, .46), vec3(1., .78, .82), luck);
      fire = mix(vec3(.42, .03, .03), vec3(.75, .13, .05), luck);
    }
    vec3 tint = bySeason(spring, summer, fire, bare);
    if (kind > 1.5) tint = mix(vec3(.02, .075, .04), vec3(.075, .17, .07), luck);
    float cover = uSnow * smoothstep(.1, .6, normalize(vNormalW).y + leaf.r * .5 - .35);
    tint = mix(tint, vec3(.86, .92, .98), cover);
    s.albedo = tint * (.62 + leaf.r * .62);
    s.normal = normalize(vNormalW);
    s.through = .62 * (.35 + .65 * vLight);
    s.ao = mix(.3, 1., vLight * vLight);
    s.wrap = .5;
    s.gloss = uWet * .22;
  `,
};

/** Spring, summer, autumn, winter fullness blended by the current season. */
const SEASON_AMOUNT = 'float bySeasonAmount(vec4 v) { return dot(v, uSeason); }';

/** Where a trunk stands, so grass and visitors can make room for it. */
export interface Trunk extends Spot {
  readonly radius: number;
}

function choosePlantings(rand: () => number): Planting[] {
  const variants = {
    round: [1, 2].map((s) => growTree(ROUND, seeded(s))),
    tall: [3, 4].map((s) => growTree(TALL, seeded(s))),
    spreading: [5, 6].map((s) => growTree(SPREADING, seeded(s))),
    spire: [7, 8].map((s) => growTree(SPIRE, seeded(s))),
  };
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(rand() * list.length)];
  const placed: Planting[] = [];
  const free = (x: number, z: number, gap: number) =>
    placed.every((p) => Math.hypot(p.at.x - x, p.at.z - z) > gap * (0.6 + p.scale * 0.4));

  for (let tries = 0; tries < 2600 && placed.length < 34; tries++) {
    const z = lerp(-34, 38, rand());
    const x = lerp(-30, 30, rand());
    const inTheWay = z < -9 && Math.abs(x) < 17 + (z + 34) * 0.1;
    if (inTheWay || radiusAt(x, z) > 0.88 || meadowAt(x, z) < 0.75) continue;
    if (Math.hypot(x - HILL.x, z - HILL.z) < 12.5 || !free(x, z, 4.7)) continue;
    const roll = rand();
    const kind = roll < 0.24 ? Kind.Evergreen : roll < 0.48 ? Kind.Blossom : Kind.Broadleaf;
    const tree = kind === Kind.Evergreen ? pick(variants.spire) : kind === Kind.Blossom ? pick(variants.spreading) : pick(rand() < 0.5 ? variants.round : variants.tall);
    placed.push({ at: new Vector3(x, heightAt(x, z) - 0.12, z), yaw: rand() * TAU, scale: lerp(0.78, 1.3, rand()), kind, tree });
  }
  return placed;
}

interface LeafBuffers {
  readonly at: number[];
  readonly turn: number[];
  readonly round: number[];
  readonly look: number[];
}

function addLeaves(out: LeafBuffers, p: Planting, share: number): void {
  const yaw = new Quaternion().setFromAxisAngle(UP, p.yaw);
  for (const t of thinned(p.tree.tufts, share)) {
    const at = t.at.clone().multiplyScalar(p.scale).applyQuaternion(yaw).add(p.at);
    const turn = yaw.clone().multiply(t.turn);
    const round = t.round.clone().applyQuaternion(yaw);
    out.at.push(at.x, at.y, at.z);
    out.turn.push(turn.x, turn.y, turn.z, turn.w);
    out.round.push(round.x, round.y, round.z, t.light);
    out.look.push(t.size * p.scale, t.luck, p.kind, t.at.y * p.scale);
  }
}

function leafGeometry(b: LeafBuffers): InstancedBufferGeometry {
  const card = new PlaneGeometry(1, 1);
  const g = new InstancedBufferGeometry();
  g.index = card.index;
  g.setAttribute('position', card.getAttribute('position'));
  g.setAttribute('normal', card.getAttribute('normal'));
  g.setAttribute('uv', card.getAttribute('uv'));
  g.setAttribute('at', new InstancedBufferAttribute(new Float32Array(b.at), 3));
  g.setAttribute('turn', new InstancedBufferAttribute(new Float32Array(b.turn), 4));
  g.setAttribute('round', new InstancedBufferAttribute(new Float32Array(b.round), 4));
  g.setAttribute('look', new InstancedBufferAttribute(new Float32Array(b.look), 4));
  g.instanceCount = b.at.length / 3;
  return g;
}

function mergeWood(plantings: readonly Planting[], flare: number): BufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const cache = new Map<Tree, BufferGeometry>();
  const m = new Matrix4();
  for (const p of plantings) {
    const g = cache.get(p.tree) ?? limbGeometry(p.tree.limbs, flare);
    cache.set(p.tree, g);
    const base = position.length / 3;
    m.compose(p.at, new Quaternion().setFromAxisAngle(UP, p.yaw), new Vector3(p.scale, p.scale, p.scale));
    const v = new Vector3();
    const [gp, gn, gu] = ['position', 'normal', 'uv'].map((name) => g.getAttribute(name));
    for (let i = 0; i < gp.count; i++) {
      v.fromBufferAttribute(gp, i).applyMatrix4(m);
      position.push(v.x, v.y, v.z);
      v.fromBufferAttribute(gn, i).transformDirection(m);
      normal.push(v.x, v.y, v.z);
      uv.push(gu.getX(i), gu.getY(i));
    }
    const gi = g.index;
    if (gi) for (let i = 0; i < gi.count; i++) index.push(gi.getX(i) + base);
  }
  const merged = new BufferGeometry();
  merged.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  merged.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3));
  merged.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  merged.setIndex(index);
  return merged;
}

const GROVE_SEED = 77;
const BOLE = 0.5;
const standing = (grove: readonly Planting[]): readonly Trunk[] => [
  { x: HILL.x, z: HILL.z, radius: 2.3 },
  ...grove.map((p) => ({ x: p.at.x, z: p.at.z, radius: BOLE * p.scale })),
];

/** Every trunk on the shell, without having to draw a single leaf. */
export const trunksOf = (): readonly Trunk[] => standing(choosePlantings(seeded(GROVE_SEED)));

export class Forest {
  readonly group = new Group();
  private readonly leaf: CanvasTexture;
  private saplings: readonly { readonly grow: IUniform<number> }[] = [];
  /** Everything standing, including whatever visitors have planted. */
  trunks: readonly Trunk[];

  /** `share` is how many of the leaves to draw. */
  constructor(private readonly env: Env, private readonly share: number) {
    this.group.name = 'forest';
    this.leaf = leafTexture();
    const elder: Planting = {
      at: new Vector3(HILL.x, heightAt(HILL.x, HILL.z) - 0.35, HILL.z),
      yaw: 2.4, scale: 1, kind: Kind.Broadleaf, tree: growTree(ELDER, seeded(23)),
    };
    const grove = choosePlantings(seeded(GROVE_SEED));
    this.group.add(this.plant([elder], 0.7, { value: 1 }), this.plant(grove, 0.45, { value: 1 }));
    this.trunks = standing(grove);
  }

  /** Builds trees as a group of their own, so they can also ride on something that moves. */
  private plant(plantings: readonly Planting[], flare: number, grow: IUniform<number>): Group {
    const grove = new Group();
    const uniforms = { uGrow: grow, uLeaf: { value: this.leaf } };
    const bark = { ...BARK, uniforms };
    const wood = new Mesh(mergeWood(plantings, flare), paint(this.env, bark));
    wood.customDepthMaterial = paintShadow(this.env, bark);
    const buffers: LeafBuffers = { at: [], turn: [], round: [], look: [] };
    plantings.forEach((p) => addLeaves(buffers, p, this.share));
    const foliage = { ...LEAVES, vertexHead: `${SEASON_AMOUNT}\n${LEAVES.vertexHead}`, uniforms };
    const leaves = new Mesh(leafGeometry(buffers), paint(this.env, foliage));
    leaves.customDepthMaterial = paintShadow(this.env, foliage);
    leaves.frustumCulled = false;
    for (const mesh of [wood, leaves]) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      grove.add(mesh);
    }
    return grove;
  }

  /** A few small old trees for the creature's own head. */
  bonsai(spots: readonly { readonly at: Vector3; readonly scale: number }[]): Group {
    const rand = seeded(31);
    return this.plant(
      spots.map(({ at, scale }, i) => ({ at, scale, yaw: rand() * TAU, kind: i % 2 ? Kind.Blossom : Kind.Broadleaf, tree: growTree(SPREADING, seeded(60 + i)) })),
      0.5,
      { value: 1 },
    );
  }

  /** Starts a new tree. It takes a few seconds to come up. */
  sprout({ x, z }: Spot): void {
    const rand = seeded((this.saplings.length + 1) * 977 + 5);
    const kind = rand() < 0.55 ? Kind.Blossom : Kind.Broadleaf;
    const shape = kind === Kind.Blossom ? SPREADING : ROUND;
    const grow = { value: 0.001 };
    const planting: Planting = { at: new Vector3(), yaw: rand() * TAU, scale: lerp(0.8, 1.15, rand()), kind, tree: growTree(shape, rand) };
    const holder = this.plant([planting], 0.45, grow);
    holder.position.set(x, heightAt(x, z) - 0.12, z);
    this.group.add(holder);
    this.saplings = [...this.saplings, { grow }];
    this.trunks = [...this.trunks, { x, z, radius: BOLE * planting.scale }];
  }

  update(dt: number): void {
    for (const { grow } of this.saplings) {
      if (grow.value < 1) grow.value = clamp(grow.value + (1.02 - grow.value) * (1 - Math.exp(-dt * 0.75)));
    }
  }
}
