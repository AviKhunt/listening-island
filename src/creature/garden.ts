import { BufferAttribute, BufferGeometry, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, Vector3, type IUniform } from 'three';
import type { Env } from '../render/env';
import { paint, type Paint } from '../render/paint';
import type { Sculpture } from '../sculpt/mesher';
import { clamp, fbm2, lerp, seeded, smoothstep } from '../shared/math';
import { BROW_MOTION } from './skin';
import { EYE } from './skull';

/** Where moss has settled on the head: high, level places that rain reaches, away from eyes and beak. */
export function mossAt(x: number, y: number, z: number, up: number): number {
  const patchy = fbm2(x * 0.5 + y * 0.35 + 9, z * 0.5 - y * 0.25 + 4, 3) - 0.5;
  const crown = smoothstep(2.6, 4.6, y) * 0.5;
  const settle = smoothstep(0.45, 0.95, up + patchy * 1.5 + crown);
  const eye = Math.hypot(Math.abs(x) - EYE.x, y - EYE.y, z - EYE.z);
  return settle * smoothstep(EYE.radius * 1.15, EYE.radius * 1.6, eye) * smoothstep(8.2, 6.2, z) * smoothstep(-1.2, 0.4, y);
}

/**
 * Anything that grows as a strand: grass on the crown, bushy brows, and the
 * long moss beard. A strand leaves its root in one direction and then droops.
 */
const STRAND: Paint = {
  name: 'strands',
  side: DoubleSide,
  vertexHead: /* glsl */ `
    attribute vec4 root;  // xyz, w length
    attribute vec4 aim;   // xyz direction, w droop
    attribute vec4 look;  // width, luck, beard, brow
    uniform vec3 uSwing;
    uniform vec3 uBrow;
    varying float vAlong; varying vec3 vLook;
    ${BROW_MOTION}
  `,
  vertex: /* glsl */ `
    float t = position.y, reach = root.w;
    vec3 base = root.xyz + browShift(root.xyz, uBrow) * step(.01, look.w + 1. - look.z);
    vec3 fall = transpose(mat3(modelMatrix)) * vec3(0., -1., 0.);
    vec3 swing = transpose(mat3(modelMatrix)) * uSwing;
    vec3 breeze = transpose(mat3(modelMatrix)) * vec3(uWind.x, 0., uWind.y) * uWind.z;
    float flutter = sin(uTime * (1.1 + look.y) + look.y * 40. + t * 2.6) * .5 + .5;
    float loose = mix(.35, 1., look.z);
    vec3 curve = aim.xyz * t + fall * aim.w * t * t + (breeze * (.1 + .16 * flutter) - swing * .55) * t * t * loose;
    curve += vec3(sin(t * 7. + look.y * 50.), 0., cos(t * 6. + look.y * 70.)) * .035 * t * (1. + look.z);
    vec3 spine = base + curve * reach;
    vec3 along = normalize(aim.xyz + fall * aim.w * 2. * t + vec3(.0001));
    vec3 eye = transpose(mat3(modelMatrix)) * (cameraPosition - (modelMatrix * vec4(spine, 1.)).xyz);
    vec3 across = normalize(cross(along, eye));
    float taper = mix(1. - t * t, (1. - t * .75) * (.75 + .25 * sin(t * 34. + look.y * 30.)), look.z);
    P = spine + across * position.x * look.x * taper;
    N = normalize(mix(normalize(eye), aim.xyz, .45) + across * position.x * 1.1);
    vAlong = t; vLook = look.yzw;
  `,
  surfaceHead: 'varying float vAlong; varying vec3 vLook;',
  surface: /* glsl */ `
    vec3 green = meadowTint(vWorld.xz * .3 + vLook.x * 9.);
    vec3 lichen = mix(vec3(.1, .13, .055), mix(vec3(.26, .34, .15), vec3(.46, .47, .3), vLook.x), vAlong);
    vec3 grass = mix(green * .4, green * 1.5 + vec3(.03, .03, 0.), vAlong);
    s.normal = normalize(vNormalW);
    s.albedo = mix(grass, lichen, max(vLook.y * .85, vLook.z * .45)) * (.75 + .5 * vLook.x);
    s.albedo = mix(s.albedo, vec3(.86, .92, .98), uSnow * smoothstep(.2, .9, vAlong) * (1. - vLook.y * .6));
    s.ao = mix(.42, 1., smoothstep(0., .45, vAlong));
    s.through = .4;
    s.wrap = .45;
    // Dew that glows at night along the beard.
    float dew = step(.8, fract(vLook.x * 57.)) * smoothstep(.93, 1., sin(vAlong * 38. + vLook.x * 90.));
    s.emissive = vec3(.25, .9, .7) * dew * vLook.y * uGlow * .9;
  `,
};

const BROWS = 460;
const CROWN = 5200;

interface Strands {
  readonly root: number[];
  readonly aim: number[];
  readonly look: number[];
}

const point = (s: Sculpture, i: number) => new Vector3(s.position[i * 3], s.position[i * 3 + 1], s.position[i * 3 + 2]);
const normalOf = (s: Sculpture, i: number) => new Vector3(s.normal[i * 3], s.normal[i * 3 + 1], s.normal[i * 3 + 2]);

function add(out: Strands, at: Vector3, aim: Vector3, length: number, droop: number, look: readonly [number, number, number, number]): void {
  out.root.push(at.x, at.y, at.z, length);
  out.aim.push(aim.x, aim.y, aim.z, droop);
  out.look.push(...look);
}

const nothing = (): Strands => ({ root: [], aim: [], look: [] });
const together = (a: Strands, b: Strands): Strands => ({ root: [...a.root, ...b.root], aim: [...a.aim, ...b.aim], look: [...a.look, ...b.look] });

/** The brows come first, so that they stay when the moss behind them is thinned. */
function browsAndCrown(upper: Sculpture, rand: () => number): Strands {
  const [crown, brows] = [nothing(), nothing()];
  const count = upper.position.length / 3;
  const loose = () => new Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5);
  for (let tries = 0; tries < 60000 && crown.look.length < 4 * CROWN; tries++) {
    const i = Math.floor(rand() * count);
    const [p, n] = [point(upper, i), normalOf(upper, i)];
    if (n.y < 0.25 || rand() > mossAt(p.x, p.y, p.z, n.y) ** 1.5) continue;
    const thick = fbm2(p.x * 0.8 + 30, p.z * 0.8 + 8, 2);
    const onSnout = smoothstep(2.5, 5, p.z);
    add(crown, p.addScaledVector(n, -0.06), n.add(loose().multiplyScalar(0.9)).normalize(), lerp(0.28, 0.85, rand()) * lerp(0.6, 1.5, thick) * lerp(1, 0.45, onSnout), 0.28, [lerp(0.05, 0.1, rand()), rand(), 0, 0]);
  }
  for (let tries = 0; tries < 60000 && brows.look.length < 4 * BROWS; tries++) {
    const i = Math.floor(rand() * count);
    const [p, n] = [point(upper, i), normalOf(upper, i)];
    const ax = Math.abs(p.x);
    const ridge = Math.hypot(p.y - lerp(3.55, 2.75, clamp((ax - 1.6) / 3)), p.z - lerp(4.85, 3.4, clamp((ax - 1.6) / 3)) - 0.15);
    if (ax < 1.4 || ax > 4.8 || ridge > 0.62 || n.z < 0.05) continue;
    const outward = new Vector3(Math.sign(p.x) * lerp(0.25, 1.1, (ax - 1.4) / 3.4), 0.55, 0.75).add(loose().multiplyScalar(0.5)).normalize();
    add(brows, p.addScaledVector(n, -0.05), outward, lerp(0.5, 1.35, rand()) * lerp(0.7, 1.25, (ax - 1.4) / 3.4), 0.42, [lerp(0.05, 0.095, rand()), rand(), 0, 1]);
  }
  return together(brows, crown);
}

function beard(jaw: Sculpture, rand: () => number): Strands {
  const out = nothing();
  const count = jaw.position.length / 3;
  // Strands gather into locks, each hanging towards its own point below the chin.
  const locks = Array.from({ length: 26 }, () => ({ x: (rand() + rand() - 1) * 2.3, z: lerp(2.4, 7.6, Math.sqrt(rand())), length: lerp(0.75, 1.3, rand()), luck: rand() }));
  for (let tries = 0; tries < 90000 && out.look.length < 4 * 760; tries++) {
    const i = Math.floor(rand() * count);
    const [p, n] = [point(jaw, i), normalOf(jaw, i)];
    if (n.y > -0.42 || p.z < 1.4 || p.z > 7.7) continue;
    const middle = Math.exp(-((p.x / 1.25) ** 2)) * smoothstep(1.2, 5.6, p.z);
    if (rand() > 0.05 + middle) continue;
    const lock = locks.reduce((a, b) => (Math.hypot(a.x - p.x, a.z - p.z) < Math.hypot(b.x - p.x, b.z - p.z) ? a : b));
    const length = (0.5 + middle * lerp(2.2, 5.2, rand())) * lock.length;
    const gather = new Vector3((lock.x * 0.55 - p.x) * 0.9, 0, (lock.z - p.z) * 0.6 + 0.35).divideScalar(Math.max(length, 1));
    const aim = n.multiplyScalar(0.12).add(gather).add(new Vector3((rand() - 0.5) * 0.12, -0.45, (rand() - 0.5) * 0.12));
    add(out, p, aim, length, 0.55, [lerp(0.05, 0.12, rand()), clamp(lock.luck * 0.7 + rand() * 0.3), 1, 0]);
  }
  return out;
}

function strandGeometry(s: Strands): InstancedBufferGeometry {
  const LEVELS = 9;
  const position: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= LEVELS; i++) {
    position.push(-0.5, i / LEVELS, 0, 0.5, i / LEVELS, 0);
    if (i < LEVELS) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  const g = new InstancedBufferGeometry();
  g.setIndex(index);
  g.setAttribute('position', shape.getAttribute('position'));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(position.length), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  g.setAttribute('root', new InstancedBufferAttribute(new Float32Array(s.root), 4));
  g.setAttribute('aim', new InstancedBufferAttribute(new Float32Array(s.aim), 4));
  g.setAttribute('look', new InstancedBufferAttribute(new Float32Array(s.look), 4));
  g.instanceCount = s.look.length / 4;
  return g;
}

/** Leaves only a `share` of the moss on the crown, 0..1. */
export function thin({ geometry }: Mesh, share: number): void {
  if (geometry instanceof InstancedBufferGeometry) geometry.instanceCount = Math.round(Math.min(geometry.instanceCount, BROWS + CROWN * share));
}

export interface HeadGarden {
  readonly crown: Mesh;
  readonly beard: Mesh;
}

export function plantHead(env: Env, upper: Sculpture, jaw: Sculpture, uniforms: { uBrow: IUniform<Vector3>; uSwing: IUniform<Vector3> }): HeadGarden {
  const rand = seeded(4004);
  const grow = (strands: Strands): Mesh => {
    const mesh = new Mesh(strandGeometry(strands), paint(env, { ...STRAND, uniforms }));
    mesh.frustumCulled = false;
    mesh.receiveShadow = true;
    return mesh;
  };
  return { crown: grow(browsAndCrown(upper, rand)), beard: grow(beard(jaw, rand)) };
}
