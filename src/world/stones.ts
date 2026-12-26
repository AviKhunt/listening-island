import { BufferAttribute, BufferGeometry, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Env } from '../render/env';
import { paint, paintShadow, type Paint } from '../render/paint';
import { fbm2, lerp, seeded, TAU } from '../shared/math';
import { smin } from '../sculpt/sdf';
import { heightAt, meadowAt, POND, pondRadiusAt, radiusAt, type Spot } from './shell';

const FACES = 11;
/** How much of every edge has been worn away. */
const ROUNDNESS = 0.24;
const SHAPES = [3, 8, 21] as const;
const BY_THE_WATER = 30;
const IN_ALL = 56;
const TRIES = 400;
const UP = new Vector3(0, 1, 0);

interface Stone extends Spot {
  readonly size: number;
}

const STONE: Paint = {
  name: 'stone',
  surface: /* glsl */ `
    vec3 p = vWorld;
    vec3 shape = normalize(vNormalW);
    vec4 grain = fbmSlope3(p * 2.6);
    float fine = grain.x;
    float layer = noise2(vec2(p.y * 7. + fbm3(p * 1.3) * 5., 3.));
    vec3 rock = mix(vec3(.12, .118, .11), vec3(.4, .385, .35), fine) * (.8 + .32 * layer);
    // Lichen: pale crusts, and a few rusty ones.
    float crust = smoothstep(.56, .66, noise3(p * 4.3 + 7.) * .72 + noise3(p * 21.) * .28);
    rock = mix(rock, mix(vec3(.5, .54, .43), vec3(.55, .31, .09), step(.68, noise3(p * 1.9 + 31.))), crust * .6);
    float moss = smoothstep(.62, .92, shape.y * .72 + fine * .62);
    s.albedo = mix(rock, meadowTint(p.xz) * (.55 + .5 * noise3(p * 34.)), moss);
    s.albedo = mix(s.albedo, vec3(.84, .9, .97), uSnow * smoothstep(.35, .7, shape.y + fine * .3));
    s.normal = roughen(s.normal, grain.yzw * mix(.42, .22, moss));
    s.ao = mix(.5, 1., fine) * mix(.45, 1., smoothstep(-.35, .25, vLocal.y));
    s.through = moss * .25;
    s.gloss = uWet * .55 * (1. - moss);
  `,
};

/** Pieces along each edge of the ball that a stone is cut from. */
const PIECES = 8;

/** A lump of rock with broken faces, rounded off by eleven thousand years of rain. `share` of its triangles, 0..1. */
export function stoneShape(seed: number, share: number): BufferGeometry {
  const rand = seeded(seed * 101);
  const cuts = Array.from({ length: FACES }, () => ({
    towards: new Vector3(rand() - 0.5, (rand() - 0.5) * 0.8, rand() - 0.5).normalize(),
    at: lerp(0.62, 0.9, rand()),
  }));
  const ball = new IcosahedronGeometry(1, Math.round(PIECES * Math.sqrt(share)) - 1);
  const bare = new BufferGeometry().setAttribute('position', ball.getAttribute('position'));
  const shape = mergeVertices(bare, 1e-4);
  const position = shape.getAttribute('position');
  const way = new Vector3();
  for (let i = 0; i < position.count; i++) {
    way.fromBufferAttribute(position, i).normalize();
    const lump = 0.84 + 0.36 * fbm2(way.x * 1.4 + way.y + seed * 7, way.z * 1.4 - way.y + 3, 3);
    const reach = cuts.reduce((r, { towards, at }) => smin(r, at / Math.max(way.dot(towards), 0.05), ROUNDNESS), lump);
    position.setXYZ(i, way.x * reach, way.y * reach * 0.78, way.z * reach);
  }
  shape.computeVertexNormals();
  shape.setAttribute('uv', new BufferAttribute(new Float32Array(position.count * 2), 2));
  return shape;
}

/** Where every stone lies: first the ones around the pond, then a few out in the meadow. */
export function layStones(rand: () => number): readonly Stone[] {
  const byWater = Array.from({ length: BY_THE_WATER }, (): Stone => {
    const a = rand() * TAU;
    const k = lerp(1, 1.22, rand());
    return { x: POND.x + Math.cos(a) * POND.rx * k, z: POND.z + Math.sin(a) * POND.rz * k, size: lerp(0.16, 0.62, rand() ** 2) };
  });
  const inMeadow = Array.from({ length: TRIES }, (): Stone => ({ x: lerp(-30, 30, rand()), z: lerp(-40, 40, rand()), size: lerp(0.2, 1.05, rand() ** 2.4) }))
    .filter(({ x, z }) => radiusAt(x, z) <= 0.93 && pondRadiusAt(x, z) >= 1.4 && meadowAt(x, z) >= 0.5)
    // Nothing should stand between a new arrival and Mossback.
    .filter(({ x, z }) => !(Math.abs(x) < 6 && z < -15));
  return [...byWater, ...inMeadow].slice(0, IN_ALL);
}

export function stones(env: Env, rand: () => number, share: number): Group {
  const group = new Group();
  const all = layStones(rand);
  const [look, shadow] = [paint(env, STONE), paintShadow(env, STONE)];
  SHAPES.forEach((seed, kind) => {
    const mine = all.filter((_, i) => i % SHAPES.length === kind);
    const mesh = new InstancedMesh(stoneShape(seed, share), look, mine.length);
    mine.forEach(({ x, z, size }, i) => {
      const at = new Vector3(x, heightAt(x, z) + size * 0.12, z);
      const turn = new Quaternion().setFromAxisAngle(UP, rand() * TAU);
      mesh.setMatrixAt(i, new Matrix4().compose(at, turn, new Vector3(size * lerp(0.85, 1.3, rand()), size * lerp(0.7, 1.1, rand()), size)));
    });
    mesh.customDepthMaterial = shadow;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  });
  return group;
}
