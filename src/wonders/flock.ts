import { BufferAttribute, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, type Vector3 } from 'three';
import type { Env } from '../render/env';
import { paint, type Paint } from '../render/paint';
import { clamp, damp, lerp, seeded, TAU } from '../shared/math';

const COUNT = 72;
const CRUISE = 11;
const SIGHT = 11;
const ELBOW_ROOM = 3.2;
const LOWEST = 11;

/** Birds in the sky, a shoal of silver fish under the sea: the same flock either way. */
const BIRD: Paint = {
  name: 'flock',
  side: DoubleSide,
  unshadowed: true,
  vertexHead: 'attribute vec4 at; attribute vec4 way; varying float vSpan; varying float vLuck;',
  vertex: /* glsl */ `
    vec3 f = normalize(way.xyz + vec3(.0001)), r = normalize(cross(f, vec3(0., 1., 0.))), u = cross(r, f);
    float span = abs(position.x), beat = at.w;
    vec3 q = position;
    float flap = sin(beat) * .75 + .12, tipLag = sin(beat - .9) * .55;
    vec3 bird = vec3(q.x, span * flap * .8 + max(0., span - .5) * tipLag, q.z);
    vec3 fish = vec3(q.x * .22 + sin(beat * .8 + q.z * 3.) * .16 * (1. - q.z), q.y + span * .06, q.z * 1.15);
    q = mix(bird, fish, uRealm.y) * mix(.95, .8, uRealm.y) * (1. - uRealm.x);
    P = at.xyz + r * q.x + u * q.y + f * q.z;
    N = normalize(u + r * sign(position.x) * -flap * .6);
    vSpan = span; vLuck = way.w;
  `,
  surfaceHead: 'varying float vSpan; varying float vLuck;',
  surface: /* glsl */ `
    vec3 bird = mix(vec3(.86, .87, .88), vec3(.16, .18, .22), smoothstep(.6, .95, vSpan));
    vec3 fish = mix(vec3(.5, .75, .8), vec3(.95, .75, .35), step(.8, vLuck));
    s.albedo = mix(bird, fish, uRealm.y);
    s.gloss = uRealm.y * .6;
    s.through = .35;
    s.wrap = .5;
  `,
};

/** Body, then two wings each made of an inner and an outer panel. */
function birdGeometry(): InstancedBufferGeometry {
  const position = [0, 0, 0.55, 0.07, 0, 0, -0.07, 0, 0, 0, 0.02, -0.5, 0.52, 0, 0.16, 0.5, 0, -0.14, 1.05, 0, -0.16, -0.52, 0, 0.16, -0.5, 0, -0.14, -1.05, 0, -0.16, 0, 0, 0.24, 0, 0, -0.18];
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(position.length), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array((position.length / 3) * 2), 2));
  g.setIndex([0, 1, 2, 1, 3, 2, 10, 4, 5, 10, 5, 11, 4, 6, 5, 10, 8, 7, 10, 11, 8, 7, 8, 9]);
  g.instanceCount = COUNT;
  return g;
}

export class Flock {
  readonly mesh: Mesh;
  /** Birds roost at night. */
  awake = true;

  /** Where each bird is, xyz plus the phase of its wingbeat. */
  private readonly at: InstancedBufferAttribute;
  /** How each bird is moving, xyz plus a personal number. */
  private readonly way: InstancedBufferAttribute;
  /** Where each bird likes to be in the flock. */
  private readonly place = new Float32Array(COUNT * 3);
  private readonly effort = new Float32Array(COUNT).fill(1);
  private clock = 0;

  constructor(private readonly env: Env) {
    const rand = seeded(616);
    const g = birdGeometry();
    this.at = new InstancedBufferAttribute(new Float32Array(COUNT * 4), 4);
    this.way = new InstancedBufferAttribute(new Float32Array(COUNT * 4), 4);
    for (let i = 0; i < COUNT; i++) {
      const a = rand() * TAU;
      const r = lerp(20, 60, rand());
      this.at.setXYZW(i, Math.cos(a) * r, lerp(18, 34, rand()), Math.sin(a) * r, rand() * 9);
      this.way.setXYZW(i, -Math.sin(a) * CRUISE, 0, Math.cos(a) * CRUISE, i / COUNT);
      const b = rand() * TAU;
      const far = Math.sqrt(rand());
      this.place.set([Math.cos(b) * far * 24, lerp(-6, 6, rand()), Math.sin(b) * far * 15], i * 3);
    }
    this.at.setUsage(DynamicDrawUsage);
    this.way.setUsage(DynamicDrawUsage);
    g.setAttribute('at', this.at);
    g.setAttribute('way', this.way);
    this.mesh = new Mesh(g, paint(env, BIRD));
    this.mesh.name = 'flock';
    this.mesh.frustumCulled = false;
  }

  /** Sends everything flying away from a point. */
  startle(from: Vector3, strength = 1): void {
    for (let i = 0; i < COUNT; i++) {
      const [x, y, z] = [this.at.getX(i) - from.x, this.at.getY(i) - from.y, this.at.getZ(i) - from.z];
      const far = Math.hypot(x, y, z) + 0.01;
      const push = (26 * clamp(1.4 - far / 120) * strength) / far;
      this.way.setXYZ(i, this.way.getX(i) + x * push, this.way.getY(i) + y * push + 0.7 * push * far, this.way.getZ(i) + z * push);
      this.effort[i] = 2.2;
    }
  }

  update(dt: number): void {
    this.mesh.visible = this.awake && this.env.uniforms.uRealm.value.x < 0.9;
    if (!this.mesh.visible) return;
    this.clock += dt;
    const t = this.clock * 0.16;
    const lead: Triple = [Math.cos(t) * 52 + Math.sin(t * 2.3) * 14, 25 + Math.sin(t * 1.7) * 10, Math.sin(t) * 60 - 8];
    for (let i = 0; i < COUNT; i++) this.fly(i, lead, dt);
    this.at.needsUpdate = true;
    this.way.needsUpdate = true;
  }

  private fly(i: number, lead: Triple, dt: number): void {
    const { at, way, place, effort } = this;
    const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
    const [vx, vy, vz] = [way.getX(i), way.getY(i), way.getZ(i)];
    const [nx, ny, nz] = this.neighbours(i, x, y, z, vx, vy, vz);
    const lift = y < LOWEST ? (LOWEST - y) * 1.4 : 0;
    const pull = 0.11;
    const wx = vx + ((lead[0] + place[i * 3] - x) * pull + nx) * dt;
    const wy = vy + ((lead[1] + place[i * 3 + 1] - y) * pull + ny + lift) * dt;
    const wz = vz + ((lead[2] + place[i * 3 + 2] - z) * pull + nz) * dt;
    const speed = Math.hypot(wx, wy, wz) + 0.01;
    const steady = lerp(1, CRUISE / speed, 1 - Math.exp(-dt * 0.8));
    way.setXYZ(i, wx * steady, wy * steady, wz * steady);
    effort[i] = damp(effort[i], clamp(0.55 + wy * 0.12, 0.25, 1.5), 1.1, dt);
    at.setXYZW(i, x + wx * steady * dt, y + wy * steady * dt, z + wz * steady * dt, at.getW(i) + dt * (3 + effort[i] * 7.5));
  }

  /** Match those nearby, but keep out of their way. */
  private neighbours(i: number, x: number, y: number, z: number, vx: number, vy: number, vz: number): Triple {
    const { at, way } = this;
    let [near, mx, my, mz, ax, ay, az] = [0, 0, 0, 0, 0, 0, 0];
    for (let j = 0; j < COUNT; j++) {
      if (j === i) continue;
      const [dx, dy, dz] = [x - at.getX(j), y - at.getY(j), z - at.getZ(j)];
      const gap = dx * dx + dy * dy + dz * dz;
      if (gap > SIGHT * SIGHT) continue;
      near++;
      mx += way.getX(j);
      my += way.getY(j);
      mz += way.getZ(j);
      if (gap > ELBOW_ROOM * ELBOW_ROOM) continue;
      const shove = 5.5 / (gap + 0.4);
      ax += dx * shove;
      ay += dy * shove;
      az += dz * shove;
    }
    if (near === 0) return [0, 0, 0];
    const k = 0.5 / near;
    return [mx * k - vx * 0.5 + ax, my * k - vy * 0.5 + ay, mz * k - vz * 0.5 + az];
  }
}

type Triple = readonly [number, number, number];
