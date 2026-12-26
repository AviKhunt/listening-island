import { BufferAttribute, BufferGeometry, Mesh } from 'three';
import type { Env } from '../render/env';
import { paint, type Paint } from '../render/paint';
import { lerp, smoothstep, TAU } from '../shared/math';
import { halfWidthAt, RIM } from '../world/shell';
import { PROFILE } from './anatomy';

/** Marginal plates round the rim. Sea turtles have about this many. */
const MARGINALS = 26;
const SPOKES = MARGINALS * 14;

const SUB = 5;

function catmull(points: typeof PROFILE, t: number): readonly [number, number] {
  const f = Math.min(t, 0.99999) * (points.length - 1);
  const i = Math.floor(f);
  const u = f - i;
  const at = (k: number) => points[Math.min(points.length - 1, Math.max(0, k))];
  const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  const blend = (c: 0 | 1) =>
    0.5 *
    (2 * p1[c] +
      (p2[c] - p0[c]) * u +
      (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * u * u +
      (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * u * u * u);
  return [blend(0), blend(1)];
}

function hullGeometry(): BufferGeometry {
  const rows = (PROFILE.length - 1) * SUB;
  const position: number[] = [];
  /** x: place along the profile, y: plate index with fraction, z: how much this is marginal plate */
  const plate: number[] = [];
  const index: number[] = [];
  for (let r = 0; r <= rows; r++) {
    const t = r / rows;
    const [radius, y] = catmull(PROFILE, t);
    const flare = smoothstep(0.06, 0.24, t) * smoothstep(0.46, 0.32, t);
    for (let s = 0; s <= SPOKES; s++) {
      const a = (s / SPOKES) * TAU;
      const p = (s / SPOKES) * MARGINALS;
      const inPlate = p - Math.floor(p);
      // Each plate swells in the middle and dips at the seam, so the rim is scalloped.
      const swell = Math.sin(inPlate * Math.PI) ** 0.55;
      const k = radius * (1 + flare * lerp(-0.035, 0.03, swell));
      const z = Math.sin(a) * k * RIM.z;
      const x = Math.cos(a) * k * halfWidthAt(Math.sin(a) * RIM.z);
      position.push(x, y - flare * (1 - swell) * 0.5, z);
      plate.push(t, p, flare);
      if (r < rows && s < SPOKES) {
        const i = r * (SPOKES + 1) + s;
        const n = i + SPOKES + 1;
        index.push(i, i + 1, n, i + 1, n + 1, n);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  geometry.setAttribute('plate', new BufferAttribute(new Float32Array(plate), 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

const HULL: Paint = {
  name: 'hull',
  vertexHead: 'attribute vec3 plate; varying vec3 vPlate;',
  vertex: 'vPlate = plate;',
  surfaceHead: 'varying vec3 vPlate;',
  surface: /* glsl */ `
    float inPlate = fract(vPlate.y);
    float id = floor(vPlate.y);
    float seam = min(inPlate, 1. - inPlate) * 2.;
    float fine = fbm3(vLocal * 1.1);
    float grain = fbm3(vLocal * vec3(4., 9., 4.));

    // Keratin: dark at the rim, streaked with honey, ringed with growth lines.
    float rings = .5 + .5 * sin((vPlate.x * 60. + seam * 5. + fine * 5.));
    vec3 dark = vec3(.052, .042, .03), honey = vec3(.44, .25, .08);
    float streak = smoothstep(.42, .72, fbm2(vec2(vPlate.y * 3.2, vPlate.x * 7. + id * 7.7)));
    vec3 keratin = mix(dark, honey, streak * .75 + rings * .1);
    vec3 belly = mix(vec3(.5, .43, .28), vec3(.68, .6, .42), fine) * (.78 + .22 * rings);
    float under = smoothstep(.4, .56, vPlate.x);
    vec3 albedo = mix(keratin, belly, under);
    albedo *= mix(.35, 1., smoothstep(0., .16, seam + under * .4));

    // Moss spills over from the meadow and gathers in the seams.
    float up = normalize(vNormalW).y;
    float moss = smoothstep(.3, .75, up * .55 + fine * .75 - smoothstep(.02, .3, vPlate.x) * .62 + (1. - seam) * .16);
    albedo = mix(albedo, meadowTint(vWorld.xz) * .72, moss * (1. - under));
    float cover = uSnow * smoothstep(.3, .7, up + fine * .4 - .2);
    albedo = mix(albedo, vec3(.84, .9, .97), cover);

    vec3 bump = vec3(noise3(vLocal * 3.) - noise3(vLocal * 3. + vec3(.2, 0., 0.)), 0., noise3(vLocal * 3.) - noise3(vLocal * 3. + vec3(0., 0., .2)));
    s.normal = normalize(s.normal + bump * .7);
    s.albedo = albedo * (.75 + .5 * grain);
    s.gloss = (1. - moss) * .42 * (1. - under * .6) + uWet * .2;
    s.ao = mix(.5, 1., smoothstep(0., .3, seam)) * mix(1., .72, under);
    s.wrap = .35;
  `,
};

/** The shell's rim and belly: everything below the turf. */
export function createHull(env: Env): Mesh {
  const mesh = new Mesh(hullGeometry(), paint(env, HULL));
  mesh.name = 'hull';
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  return mesh;
}
