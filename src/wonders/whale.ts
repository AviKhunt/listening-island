import { BufferAttribute, BufferGeometry, Mesh, Vector3, type IUniform } from 'three';
import type { Env } from '../render/env';
import { paint, type Paint } from '../render/paint';
import { capsule, ellipsoid, smax, smin } from '../sculpt/sdf';
import { sculpt, type Sculpture } from '../sculpt/mesher';
import { lerp, smoothstep, TAU } from '../shared/math';

/** Fins are thin, so they are modelled in a space squashed along y and scaled back. */
const FLAT = 2.6;
const fin = (x: number, y: number, z: number, a: readonly [number, number, number], b: readonly [number, number, number], ra: number, rb: number): number =>
  capsule(x, y * FLAT, z, a[0], a[1] * FLAT, a[2], b[0], b[1] * FLAT, b[2], ra, rb) / FLAT;

/** A humpback, ninety metres long, facing +z. */
export function whaleShape(x: number, y: number, z: number): number {
  const ax = Math.sqrt(x * x + 0.05);
  let d = ellipsoid(ax, y, z - 8, 8.4, 8.0, 33);
  d = smin(d, capsule(ax, y, z, 0, 0.6, -16, 0, 1.4, -42, 4.8, 1.35), 7);
  d = smin(d, ellipsoid(ax, y + 0.4, z - 29, 6.4, 4.9, 14.5), 5);
  d = smin(d, ellipsoid(ax, y + 3.4, z - 22, 6.7, 5.2, 18), 4);
  d = smin(d, ellipsoid(x * 2.3, y - 8.4, z + 11.5, 1.7, 2.0, 4.2) / 2.3, 1.6);
  d = smin(d, fin(ax, y, z, [6.2, -3.4, 17], [17, -5.6, 9], 3.5, 2.7), 1.8);
  d = smin(d, fin(ax, y, z, [17, -5.6, 9], [26, -6.4, -3], 2.7, 0.7), 1.2);
  d = smin(d, fin(ax, y, z, [0.4, 1.4, -42], [8, 1.5, -46.5], 3.4, 2.7), 1.6);
  d = smin(d, fin(ax, y, z, [8, 1.5, -46.5], [14.5, 1.5, -53], 2.7, 0.5), 1.0);
  return smax(d, -capsule(ax, y, z, 5.9, -2.4, 38, 6.9, -1.2, 21, 0.22, 0.22), 0.5);
}

const BOX = { min: [-28, -12, -56], max: [28, 13, 46] } as const;

export const carveWhale = (): Sculpture => sculpt(whaleShape, BOX, 0.95);

const WHALE: Paint = {
  name: 'whale',
  unshadowed: true,
  vertexHead: /* glsl */ `
    attribute float ao; uniform float uSwim; varying float vAo; varying vec3 vRest;
    vec3 swum(vec3 p) {
      float back = smoothstep(12., -52., p.z);
      p.y += sin(uSwim + p.z * .055) * back * back * 8.5 + sin(uSwim + .8) * .9;
      float reach = max(0., abs(p.x) - 6.) * smoothstep(26., 12., abs(p.z - 6.));
      p.y += sin(uSwim * .5 + 1. - reach * .06) * reach * .22;
      return p;
    }
  `,
  vertex: /* glsl */ `
    vRest = normal; vAo = ao;
    vec3 t = normalize(cross(normal, vec3(.13, .9, .4))), b = cross(normal, t);
    P = swum(position);
    N = normalize(cross(swum(position + t * .3) - P, swum(position + b * .3) - P));
  `,
  surfaceHead: 'varying float vAo; varying vec3 vRest;',
  surface: /* glsl */ `
    vec3 q = vLocal;
    float mottled = fbm3(q * .22);
    float belly = smoothstep(-.05, -.6, vRest.y + (mottled - .5) * .5) * smoothstep(-22., 4., q.z);
    float pleat = .5 + .5 * sin(q.x * 3.4 + sin(q.z * .1));
    vec3 back = mix(vec3(.045, .075, .11), vec3(.12, .17, .22), mottled);
    vec3 pale = mix(vec3(.5, .54, .55), vec3(.72, .73, .7), mottled) * mix(.55, 1., pleat);
    vec3 color = mix(back, pale, belly);
    float finPale = smoothstep(9., 16., abs(q.x)) * smoothstep(.2, -.3, vRest.y);
    color = mix(color, vec3(.6, .63, .64), finPale);
    // Barnacles on the chin and fins, moss along the spine: it has been flying a long time.
    float crust = smoothstep(.68, .75, noise3(q * 1.7)) * smoothstep(.5, .75, fbm3(q * .3 + 9.));
    color = mix(color, vec3(.62, .6, .52), crust * .7);
    float moss = smoothstep(.72, .95, vRest.y + (fbm3(q * .4) - .5) * .7) * smoothstep(-34., 0., q.z);
    color = mix(color, meadowTint(q.xz) * .6, moss * .65);
    float eye = smoothstep(.62, .5, length(vec3(abs(q.x) - 6.75, q.y + 2.1, q.z - 19.5) * vec3(.5, 1., 1.)));
    color = mix(color, vec3(.01), eye);
    // At night, constellations drift along its flanks.
    vec3 cell = cells3(q * .32);
    float dot_ = smoothstep(.2, .03, cell.x) * step(.45, cell.z);
    float wave = .4 + .6 * sin(uTime * 1.1 - q.z * .1 + cell.z * 6.);
    s.emissive = mix(vec3(.2, .75, 1.), vec3(.6, .5, 1.), cell.z) * dot_ * wave * uGlow * (1. - belly * .7) * 1.6;
    s.emissive += vec3(.1, .3, .4) * uGlow * smoothstep(.4, 1., pleat) * belly * .12;
    s.albedo = color;
    s.ao = vAo;
    s.gloss = .34 * (1. - moss);
    s.wrap = .4;
  `,
};

const LAP_SECONDS = 104;
/** She comes up on the left and crosses behind the head. */
const ENTRANCE = 0.86;

/** A sky whale that circles the island, surfacing out of the clouds and sinking back into them. */
export class Whale {
  readonly mesh: Mesh;
  private readonly swim: IUniform<number> = { value: 0 };
  private amount = 0;
  private lap = 0.6;

  constructor(env: Env, shape: Sculpture) {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(shape.position, 3));
    g.setAttribute('normal', new BufferAttribute(shape.normal, 3));
    g.setAttribute('ao', new BufferAttribute(shape.ao, 1));
    g.setAttribute('uv', new BufferAttribute(new Float32Array((shape.position.length / 3) * 2), 2));
    g.setIndex(new BufferAttribute(shape.index, 1));
    this.mesh = new Mesh(g, paint(env, { ...WHALE, uniforms: { uSwim: this.swim } }));
    this.mesh.name = 'whale';
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  get position(): Vector3 {
    return this.mesh.position;
  }

  set(amount: number): void {
    if (this.amount < 0.02 && amount >= 0.02) this.lap = ENTRANCE;
    this.amount = amount;
    this.mesh.visible = amount > 0.02;
  }

  /** `open` is 0 above the clouds and 1 where there are none to hide in. */
  private at(lap: number, open: number): Vector3 {
    const a = lap * TAU;
    const hidden = 1 - smoothstep(0.02, 0.9, this.amount);
    // Closest where the visitor faces, and highest there too.
    const radius = lerp(112, 178, 0.5 - 0.5 * Math.cos(a)) + hidden * open * 900;
    const wave = Math.cos(a * 3);
    const y = lerp(-26, 34, 0.5 + 0.5 * wave) - hidden * (1 - open) * 85;
    return new Vector3(Math.sin(a) * radius, lerp(y, y * 0.5 + 8, open), -Math.cos(a) * radius * 1.08);
  }

  update(dt: number, open: number): void {
    if (!this.mesh.visible) return;
    this.lap = (this.lap + dt / LAP_SECONDS) % 1;
    this.swim.value += dt * 1.05;
    const here = this.at(this.lap, open);
    const next = this.at(this.lap + 0.012, open);
    this.mesh.position.copy(here);
    this.mesh.up.set(Math.sin(this.lap * TAU) * -0.18, 1, Math.cos(this.lap * TAU) * 0.18);
    // The model faces +z, which is the way lookAt points a mesh.
    this.mesh.lookAt(next);
  }
}
