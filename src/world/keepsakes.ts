import { DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, Vector3 } from 'three';
import type { Memory, MemoryKind } from '../mind/memory';
import type { Env } from '../render/env';
import { paint, type Paint } from '../render/paint';
import type { RGB } from '../shared/color';
import { damp, lerp, seeded, TAU } from '../shared/math';
import { flowerGeometry } from './flower';
import { heightAt, meadowAt, SPAWN } from './shell';

interface Bed {
  readonly x: number;
  readonly z: number;
}
interface Trunk extends Bed {
  readonly radius: number;
}

const APART = 0.95;
const MOST = 48;
const FLOWER_HEIGHT = 0.62;
/** Flowers further away than this cannot be picked. */
const FURTHEST_PICK = 14;
/** Even a distant flower forgives being missed by this many radians. */
const EASY_TO_HIT = 0.042;
/** Metres to either side of a flower that still count as touching it. */
const PETAL_SPAN = 0.39;

const COLORS: Readonly<Record<MemoryKind, RGB>> = {
  home: [1, 0.62, 0.24], love: [1, 0.3, 0.42], work: [0.32, 0.62, 1], companion: [1, 0.55, 0.45], event: [1, 0.86, 0.5], hope: [0.72, 0.46, 1], told: [0.4, 0.95, 0.78],
};

const seedOf = (id: string): number => [...id].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619), 2166136261) >>> 0;

/** Finds a place in the grass for a memory, close to where visitors arrive and always the same one. */
export function bedFor(id: string, taken: readonly Bed[], trunks: readonly Trunk[]): Bed {
  const random = seeded(seedOf(id));
  let reach = 4.5;
  for (let tries = 0; ; tries++) {
    const a = random() * TAU;
    const r = 2.6 + random() * reach;
    const bed = { x: SPAWN.x + Math.cos(a) * r * 1.35, z: SPAWN.z + 1.5 + Math.sin(a) * r };
    const free = meadowAt(bed.x, bed.z) > 0.55 && taken.every((t) => Math.hypot(t.x - bed.x, t.z - bed.z) > APART) && trunks.every((t) => Math.hypot(t.x - bed.x, t.z - bed.z) > t.radius + 0.7);
    if (free) return bed;
    if (tries % 12 === 11) reach += 1;
  }
}

const KEEPSAKE: Paint = {
  name: 'keepsakes',
  side: DoubleSide,
  vertexHead: 'attribute vec4 bed; attribute vec4 tint; attribute float part; varying vec3 vTint; varying float vPart; varying float vPulse;',
  vertex: /* glsl */ `
    float grown = tint.w, s = fract(bed.x * 7.31 + bed.z * 3.17);
    float open = smoothstep(.45, 1., grown);
    vec3 q = position;
    // Petals start folded upwards and open as the flower grows.
    if (part > .5) {
      float out_ = length(q.xz);
      q.xz *= mix(.25, 1., open);
      q.y += out_ * mix(1.5, .1, open);
    }
    q.y += (part > .5 ? ${FLOWER_HEIGHT.toFixed(2)} : 0.);
    float c = cos(s * 6.28), n = sin(s * 6.28);
    q.xz = mat2(c, n, -n, c) * q.xz;
    float size = smoothstep(0., .8, grown) * mix(.9, 1.25, s);
    vec2 sway = vec2(sin(uTime * 1.1 + s * 20.), cos(uTime * .9 + s * 31.)) * .05 * (.4 + uWind.z) * q.y * q.y * 2.4;
    P = bed.xyz + vec3(q.x + sway.x, q.y, q.z + sway.y) * size;
    N = normalize(mix(normal, vec3(0., 1., 0.), .5));
    vTint = tint.rgb; vPart = part; vPulse = .75 + .25 * sin(uTime * 1.3 + s * 40.) + bed.w * 2.2;
  `,
  surfaceHead: 'varying vec3 vTint; varying float vPart; varying float vPulse;',
  surface: /* glsl */ `
    float petal = step(.5, vPart), heart = step(1.5, vPart);
    float along = length(vLocal.xz) * 4.5;
    s.albedo = mix(vec3(.16, .34, .1), mix(vTint, vec3(1.), .22 * along), petal);
    s.albedo = mix(s.albedo, vec3(1., .9, .55), heart);
    s.through = .8;
    s.emissive = (vTint * petal * mix(1., .35, clamp(along, 0., 1.)) * .5 + vec3(1., .8, .4) * heart * .9) * vPulse * mix(.5, 1.5, uGlow);
  `,
};

/** Everything a visitor has told Mossback, growing in the grass where they arrived. */
export class Keepsakes {
  readonly mesh: Mesh;
  private planted: readonly (Memory & { readonly at3: Vector3 })[] = [];
  private readonly beds = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  private readonly tints = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
  private readonly geometry: InstancedBufferGeometry;
  private near: string | null = null;

  constructor(env: Env, private readonly trunks: readonly Trunk[]) {
    this.geometry = flowerGeometry();
    this.geometry.setAttribute('bed', this.beds);
    this.geometry.setAttribute('tint', this.tints);
    this.geometry.instanceCount = 0;
    this.mesh = new Mesh(this.geometry, paint(env, KEEPSAKE));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
  }

  /** Shows exactly these memories. New ones grow; ones already here stay as they are. */
  show(memories: readonly Memory[]): void {
    const kept = this.planted.filter((p) => memories.some((m) => m.id === p.id));
    const grownBefore = new Map(kept.map((p) => [p.id, this.grownOf(p.id)]));
    const fresh = memories.filter((m) => !kept.some((p) => p.id === m.id));
    const all = fresh.reduce((sofar, m) => {
      const bed = bedFor(m.id, sofar.map((p) => ({ x: p.at3.x, z: p.at3.z })), this.trunks);
      return [...sofar, { ...m, at3: new Vector3(bed.x, heightAt(bed.x, bed.z) - 0.03, bed.z) }];
    }, kept).slice(-MOST);
    this.planted = all;
    all.forEach((p, i) => {
      this.beds.setXYZW(i, p.at3.x, p.at3.y, p.at3.z, 0);
      this.tints.setXYZW(i, ...COLORS[p.kind], grownBefore.get(p.id) ?? 0);
    });
    this.geometry.instanceCount = all.length;
    this.mesh.visible = all.length > 0;
    this.beds.needsUpdate = this.tints.needsUpdate = true;
  }

  get count(): number {
    return this.planted.length;
  }

  /** Where the flowers stand. */
  get places(): readonly Vector3[] {
    return this.planted.map((p) => p.at3);
  }

  placeOf(id: string): Vector3 | null {
    return this.planted.find((p) => p.id === id)?.at3 ?? null;
  }

  /** The memory whose flower is nearest to a line of sight, if it is near enough. */
  along(eye: Vector3, direction: Vector3): { readonly memory: Memory; readonly distance: number } | null {
    const to = new Vector3();
    const found = this.planted
      .map((m) => {
        to.copy(m.at3).setY(m.at3.y + FLOWER_HEIGHT).sub(eye);
        return { memory: m, off: to.angleTo(direction), distance: to.length() };
      })
      .filter(({ off, distance }) => distance < FURTHEST_PICK && off < Math.max(EASY_TO_HIT, PETAL_SPAN / distance));
    return found.sort((a, b) => a.off - b.off)[0] ?? null;
  }

  highlight(id: string | null): void {
    this.near = id;
  }

  update(dt: number): void {
    if (!this.mesh.visible) return;
    this.planted.forEach((p, i) => {
      this.tints.setW(i, damp(this.tints.getW(i), 1, 0.55, dt));
      this.beds.setW(i, lerp(this.beds.getW(i), p.id === this.near ? 1 : 0, 1 - Math.exp(-dt * 8)));
    });
    this.beds.needsUpdate = this.tints.needsUpdate = true;
  }

  private grownOf(id: string): number {
    const i = this.planted.findIndex((p) => p.id === id);
    return i < 0 ? 0 : this.tints.getW(i);
  }
}
