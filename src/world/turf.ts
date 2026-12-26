import { DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, type BufferGeometry, type DataTexture, type IUniform, type Vector3 } from 'three';
import type { Env } from '../render/env';
import { paint, type Paint } from '../render/paint';
import { seeded } from '../shared/math';
import { LAND } from './land';
import { heightAt, radiusAt } from './shell';

const TILE = 22;

/**
 * Thick grass that only exists around the visitor. Every blade lives in one
 * square tile that wraps as they walk, so the density never has to pay for the
 * whole island.
 */
const TURF: Paint = {
  name: 'turf',
  side: DoubleSide,
  vertexHead: /* glsl */ `
    ${LAND}
    uniform vec3 uHere;
    attribute vec4 seed;
    varying float vTip;
    varying float vLuck;
    varying float vGust;
    varying vec2 vRoot;
  `,
  vertex: /* glsl */ `
    float t = position.y;
    vec2 spot = uHere.xz + mod(seed.xy * ${TILE.toFixed(1)} - uHere.xz + ${(TILE / 2).toFixed(1)}, ${TILE.toFixed(1)}) - ${(TILE / 2).toFixed(1)};
    vec4 land = landAt(spot);
    float away = length(spot - uHere.xz);
    float fade = smoothstep(${(TILE * 0.5).toFixed(1)}, ${(TILE * 0.3).toFixed(1)}, away);
    float alive = step(seed.z, land.y * 1.02 - .02) * fade;
    float clump = noise2(spot * .8 + 4.) * .65 + noise2(spot * .23) * .6;
    float tall = mix(.1, .34, seed.w) * mix(.55, 1.5, clump) * mix(.45, 1., land.y) * dot(uSeason, vec4(.9, 1., .95, .6)) * (1. - uSnow * .5);
    float wide = mix(.011, .02, fract(seed.w * 7.3)) * (1. + away * .09);
    float yaw = seed.z * 43.;
    vec2 facing = vec2(cos(yaw), sin(yaw));
    vec2 toEye = normalize(cameraPosition.xz - spot + .001);
    vec2 across = normalize(mix(vec2(facing.y, -facing.x), vec2(toEye.y, -toEye.x), .5));
    float wind = gust(spot);
    float shiver = sin(uTime * (3.6 + seed.w * 2.4) + seed.z * 60. + spot.x) * .07;
    vec2 push = uWind.xy * uWind.z * (.14 + wind) + facing * (mix(-.1, .55, fract(seed.z * 17.)) + shiver * uWind.z);
    vec2 apart = spot - uVisitor.xz;
    float near = smoothstep(.95, .12, length(apart));
    push += normalize(apart + .001) * near * 1.3;
    float bend = t * t;
    tall *= alive;
    P = vec3(spot.x, land.x - .02, spot.y);
    P.xz += across * position.x * wide * alive * (1. - t * t * .9);
    P.y += tall * t * (1. - bend * dot(push, push) * .24) * (1. - near * .45 * t);
    P.xz += push * bend * tall * .85;
    vec3 slope = vec3(land.z, sqrt(max(0., 1. - dot(land.zw, land.zw))), land.w);
    N = normalize(slope + vec3(across.x, 0., across.y) * position.x * 1.2 - vec3(push.x, 0., push.y) * .2 * t);
    vTip = t; vLuck = seed.w; vGust = wind; vRoot = spot;
  `,
  surfaceHead: 'varying float vTip; varying float vLuck; varying float vGust; varying vec2 vRoot;',
  surface: /* glsl */ `
    vec3 root = meadowTint(vRoot);
    vec3 tip = root * bySeason(vec3(1.75, 1.6, 1.5), vec3(1.7, 1.55, 1.35), vec3(1.6, 1.5, 1.3), vec3(1.5)) + bySeason(vec3(.03, .035, 0.), vec3(.025, .03, 0.), vec3(.05, .025, 0.), vec3(.03));
    vec3 blade = mix(root * .34, tip, smoothstep(0., 1., vTip));
    blade *= .78 + .44 * vLuck;
    blade += tip * vGust * vTip * .32;
    s.albedo = mix(blade, vec3(.86, .92, .98), uSnow * smoothstep(.12, .7, vTip + vLuck * .3) * .9);
    s.normal = normalize(vNormalW);
    s.ao = mix(.3, 1., vTip);
    s.through = .55 * vTip;
    s.gloss = uWet * .25 * vTip;
    s.wrap = .42;
  `,
};

export class Turf {
  readonly mesh: Mesh<InstancedBufferGeometry>;
  private readonly here: IUniform<Vector3>;

  constructor(env: Env, land: IUniform<DataTexture>, blade: BufferGeometry, private readonly blades: number) {
    this.here = { value: env.uniforms.uVisitor.value.clone() };
    const g = new InstancedBufferGeometry();
    g.index = blade.index;
    Object.entries(blade.attributes).forEach(([name, attribute]) => g.setAttribute(name, attribute));
    const rand = seeded(8);
    g.setAttribute('seed', new InstancedBufferAttribute(Float32Array.from({ length: blades * 4 }, rand), 4));
    g.instanceCount = blades;
    this.mesh = new Mesh(g, paint(env, { ...TURF, uniforms: { uLand: land, uHere: this.here } }));
    this.mesh.name = 'turf';
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
  }

  update(eye: Vector3, detail: number): void {
    const grounded = radiusAt(eye.x, eye.z) < 1.1 && eye.y - heightAt(eye.x, eye.z) < 9;
    this.mesh.visible = grounded && detail > 0;
    this.mesh.geometry.instanceCount = Math.round(this.blades * detail);
    this.here.value.copy(eye);
  }
}
