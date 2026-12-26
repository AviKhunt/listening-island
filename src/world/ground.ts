import { BufferAttribute, BufferGeometry, Mesh } from 'three';
import type { Env } from '../render/env';
import { paint, type Paint } from '../render/paint';
import { smoothstep, TAU } from '../shared/math';
import { halfWidthAt, heightAt, normalAt, pathAt, pondRadiusAt, RIM, scuteAt } from './shell';

const RINGS = 150;
const SPOKES = 300;

/** Walks the shell in rings, so the rim is a clean curve at any resolution. */
function groundGeometry(rings: number, spokes: number): BufferGeometry {
  const count = (rings + 1) * (spokes + 1);
  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  /** x: path, y: distance to seam, z: shoreline, w: nearness to rim */
  const ground = new Float32Array(count * 4);
  const index: number[] = [];
  let v = 0;
  for (let r = 0; r <= rings; r++) {
    const k = r / rings;
    for (let s = 0; s <= spokes; s++, v++) {
      const a = (s / spokes) * TAU;
      const z = Math.sin(a) * k * RIM.z;
      const x = Math.cos(a) * k * halfWidthAt(z);
      const lip = smoothstep(0.975, 1, k) * 0.9;
      position.set([x, heightAt(x, z) - lip, z], v * 3);
      normal.set(normalAt(x, z, 0.3), v * 3);
      ground.set([pathAt(x, z), scuteAt(x, z).edge, pondRadiusAt(x, z), k], v * 4);
      if (r < rings && s < spokes) {
        const next = v + spokes + 1;
        index.push(v, v + 1, next, v + 1, next + 1, next);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(position, 3));
  geometry.setAttribute('normal', new BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(count * 2), 2));
  geometry.setAttribute('ground', new BufferAttribute(ground, 4));
  geometry.setIndex(index);
  return geometry;
}

const GROUND: Paint = {
  name: 'ground',
  vertexHead: 'attribute vec4 ground; varying vec4 vGround;',
  vertex: 'vGround = ground;',
  surfaceHead: /* glsl */ `
    varying vec4 vGround;
    /** Which way a height rises across the screen, as a slope in the world. */
    vec3 rise(float height, vec3 normal) {
      vec3 px = dFdx(vWorld), py = dFdy(vWorld);
      vec3 a = cross(py, normal), b = cross(normal, px);
      float area = dot(px, a);
      return (dFdx(height) * a + dFdy(height) * b) * sign(area) / max(abs(area), 1e-6);
    }
  `,
  surface: /* glsl */ `
    vec2 xz = vLocal.xz;
    // Sampled through the whole shell rather than from above, so that nothing smears down a slope.
    vec4 soil = fbmSlope3(vLocal * 2.3);
    float fine = soil.x;
    vec3 meadow = meadowTint(xz) * (.62 + .3 * fine);

    // Worn earth on the seams, with pebbles pressed into it.
    float path = smoothstep(.3, .62, vGround.x + (fine - .5) * .5);
    vec3 cell = cells3(vec3(xz * 5.6 + (fine - .5) * 2.4, 1.3));
    float pebble = smoothstep(.3, .24, cell.x) * step(.58, cell.z);
    vec3 earth = mix(vec3(.27, .2, .125), vec3(.47, .37, .25), fine);
    earth = mix(earth, mix(vec3(.19, .175, .15), vec3(.4, .36, .3), fract(cell.z * 7.)), pebble * .7);

    // Wet sand round the pond.
    float shore = smoothstep(1.3, 1.08, vGround.z + (fine - .5) * .16);
    float soaked = smoothstep(1.07, .97, vGround.z + (fine - .5) * .05);
    vec3 beach = mix(vec3(.42, .36, .25), vec3(.2, .19, .14), soaked) * (.7 + .6 * fine);
    float shingle = 0., stone = 0., wet = 0.;
    float near = smoothstep(34., 12., distance(cameraPosition, vWorld));
    if (shore > .01 && near > .01) {
      vec3 bed = cells3(vLocal * vec3(6.4, 8.2, 6.4) + soil.yzw * .12);
      stone = smoothstep(.02, .32, bed.y) * smoothstep(.66, .4, bed.x) * step(.24 - soaked * .2, fract(bed.z * 5.3));
      shingle = sqrt(stone) * near * shore;
      float kind = fract(bed.z * 17.);
      vec3 rock = kind < .45 ? vec3(.3, .29, .27) : kind < .72 ? vec3(.45, .36, .27) : kind < .9 ? vec3(.2, .22, .24) : vec3(.66, .63, .57);
      rock *= (.75 + .5 * noise3(vLocal * 31. + bed.z * 40.)) * mix(1., .55, soaked);
      beach = mix(beach * (1. - near * .35), rock, smoothstep(.0, .35, stone) * near);
      wet = soaked * stone * near;
    }
    vec3 albedo = mix(meadow, earth, path * .9);
    albedo = mix(albedo, beach, shore);

    // Steep slopes show the shell through the moss.
    float steep = smoothstep(.86, .68, normalize(vNormalW).y + (fine - .5) * .12);
    albedo = mix(albedo, vec3(.2, .19, .13) * (.6 + fine * .8), steep * .75);

    float cover = uSnow * smoothstep(.28, .62, normalize(vNormalW).y - .22 + fine * .35 - shore * .4 - path * .16);
    albedo = mix(albedo, vec3(.84, .9, .97), smoothstep(.1, .55, cover));

    s.normal = roughen(s.normal, soil.yzw * mix(.3, .1, max(uSnow, shingle)));
    if (shingle > .01) s.normal = roughen(s.normal, clamp(rise(shingle * .055, s.normal), -1.6, 1.6) * (1. - cover));
    s.albedo = albedo * mix(1., .66, uWet * (1. - uSnow));
    s.gloss = max(uWet * .35 * (.5 + path), shore * mix(.2, .55, wet));
    s.ao = mix(.72, 1., fine) * mix(1., .82, path) * mix(1., .45 + .55 * stone, shore * near);
    s.wrap = .3;
  `,
};

/** `share` of its triangles, 0..1. */
export function createGround(env: Env, share: number): Mesh {
  const each = Math.sqrt(share);
  const mesh = new Mesh(groundGeometry(Math.round(RINGS * each), Math.round(SPOKES * each)), paint(env, GROUND));
  mesh.name = 'ground';
  mesh.receiveShadow = true;
  return mesh;
}
