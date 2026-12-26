import { BufferAttribute, BufferGeometry, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, Points, Vector3, Vector4, type IUniform } from 'three';
import type { Env } from '../render/env';
import { lerp, seeded } from '../shared/math';
import { glowMaterial } from './glow';

/** Shooting stars, all falling away from one quarter of the sky. */
export class Meteors {
  readonly mesh: Mesh;
  private readonly amount: IUniform<number> = { value: 0 };

  constructor(env: Env) {
    const count = 26;
    const g = new InstancedBufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('seed', new InstancedBufferAttribute(Float32Array.from({ length: count }, seeded(55)), 1));
    g.instanceCount = count;
    const vertex = /* glsl */ `
      attribute float seed; uniform float uAmount; varying vec2 vUv; varying float vLife; varying float vHue;
      void main() {
        float period = 3.2 + seed * 6.5;
        float cycle = uTime / period + seed * 37.;
        float n = floor(cycle), life = fract(cycle) * period / (.75 + seed * .7);
        vec2 h = hash22(vec2(n, seed * 91.));
        float a = (h.x - .5) * 3.4, e = .35 + h.y * .75;
        vec3 start = vec3(sin(a) * cos(e), sin(e), -cos(a) * cos(e));
        vec3 way = normalize(vec3(.75 + h.y * .3, -.42, .16));
        float trail = .1 + h.x * .16;
        vec3 head = normalize(start + way * life * .62);
        vec3 tail = normalize(start + way * max(0., life * .62 - trail * smoothstep(0., .3, life)));
        vec3 across = normalize(cross(head, tail - head + vec3(.00001)));
        vec3 d = mix(head, tail, position.y) + across * position.x * .0021 * (1. - position.y * .8);
        vUv = position.xy; vHue = h.y;
        vLife = smoothstep(0., .12, life) * smoothstep(1., .55, life) * step(fract(seed * 47.), uAmount) * step(life, 1.);
        gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * d, 1.)).xyww;
      }`;
    const fragment = /* glsl */ `
      varying vec2 vUv; varying float vLife; varying float vHue;
      void main() {
        float body = pow(1. - vUv.y, 2.2) * smoothstep(1., .1, abs(vUv.x));
        vec3 tint = mix(vec3(.62, .95, .9), vec3(1., .82, .55), vHue);
        gl_FragColor = vec4((tint * body * 1.6 + vec3(1.) * smoothstep(.06, 0., vUv.y) * body * 3.) * vLife, 1.);
        // finish
      }`;
    this.mesh = new Mesh(g, glowMaterial(env, 'meteors', vertex, fragment, { uAmount: this.amount }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -8;
    this.mesh.visible = false;
  }

  set(amount: number): void {
    this.amount.value = amount;
    this.mesh.visible = amount > 0.01;
  }
}

const SHELLS = 9;
const SPARKS = 170;
/** Each spark is drawn several times, a little in the past, to leave a trail. */
const TRAIL = 5;
const CLIMB = 1.35;
const TINTS = [[1, 0.42, 0.16], [0.4, 0.85, 1], [1, 0.82, 0.38], [0.68, 0.45, 1], [0.45, 1, 0.55], [1, 0.4, 0.62]] as const;

/** Fireworks bursting over the clouds ahead. */
export class Fireworks {
  readonly points: Points;
  private readonly at = Array.from({ length: SHELLS }, () => new Vector4(0, 0, 0, -99));
  private readonly look = Array.from({ length: SHELLS }, () => new Vector4(1, 1, 1, 0));
  private readonly pixel: IUniform<number> = { value: 1 };
  private readonly pending: { readonly time: number; readonly at: Vector3 }[] = [];
  private amount = 0;
  private nextLaunch = 0;
  private slot = 0;

  /** `onBurst` hears each explosion as it happens. */
  constructor(private readonly env: Env, private readonly onBurst: (at: Vector3) => void) {
    const rand = seeded(808);
    const g = new BufferGeometry();
    const total = SHELLS * SPARKS * TRAIL;
    const spark = new Float32Array(total * 4);
    const shell = new Float32Array(total);
    for (let n = 0; n < SHELLS * SPARKS; n++) {
      const y = rand() * 2 - 1;
      const a = rand() * Math.PI * 2;
      const flat = Math.sqrt(1 - y * y);
      const reach = lerp(0.8, 1, rand());
      const one = [Math.cos(a) * flat * reach, y * reach, Math.sin(a) * flat * reach, rand()];
      for (let k = 0; k < TRAIL; k++) {
        spark.set(one, (n * TRAIL + k) * 4);
        shell[n * TRAIL + k] = Math.floor(n / SPARKS) + k / TRAIL;
      }
    }
    g.setAttribute('position', new BufferAttribute(new Float32Array(total * 3), 3));
    g.setAttribute('spark', new BufferAttribute(spark, 4));
    g.setAttribute('shell', new BufferAttribute(shell, 1));
    const vertex = /* glsl */ `
      attribute vec4 spark; attribute float shell; uniform vec4 uAt[${SHELLS}]; uniform vec4 uLook[${SHELLS}]; uniform float uPixel; varying vec3 vColor;
      void main() {
        int n = int(shell + .001);
        vec4 at = uAt[n], look = uLook[n];
        float lag = fract(shell + .001);
        float age = uTime - at.w - ${CLIMB.toFixed(2)};
        if (age > 0.) age = max(0., age - lag * .34 * smoothstep(0., .5, age));
        vec3 p; float light, size = 1.;
        if (age < 0.) {
          float k = clamp(1. + age / ${CLIMB.toFixed(2)}, 0., 1.);
          p = mix(vec3(at.x * .8, -30., at.z * .8), at.xyz, 1. - pow(1. - k, 1.8));
          // One bright head, and a thin tail of embers falling behind it.
          float behind = spark.w * spark.w;
          p.y -= behind * 11. * k; p.xz += spark.xz * (.05 + behind * .5);
          light = pow(1. - spark.w, 5.) * .5 * step(lag, .01) * step(0., uTime - at.w);
          size = .55;
          vColor = vec3(1., .72, .36) * light;
        } else {
          float style = look.w;
          vec3 d = spark.xyz;
          if (style > 1.5) d = normalize(vec3(d.x, d.y * .16, d.z)) * (.75 + .25 * spark.w);
          float speed = style > .5 && style < 1.5 ? 46. : 58.;
          float slow = (1. - exp(-age * 1.5)) / 1.5;
          p = at.xyz + d * speed * slow * (.75 + .5 * spark.w * step(style, .5));
          p.y -= age * age * (style > .5 && style < 1.5 ? 3.6 : 1.9);
          float life = style > .5 && style < 1.5 ? 4.2 : 2.7 + spark.w;
          float fade = clamp(1. - age / life, 0., 1.);
          light = fade * fade * (1. + 5. * exp(-age * 7.));
          light *= mix(1., step(.35, fract(uTime * 9. + spark.w * 40.)), smoothstep(.55, .2, fade)) * (1. - lag) * (1. - lag);
          vColor = mix(look.rgb, vec3(1., .95, .8), exp(-age * 3.) * .8) * light;
        }
        vec4 view = viewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * view;
        gl_PointSize = uPixel * clamp(520. * size / -view.z, 1.4, 11.) * step(.004, light);
      }`;
    const fragment = /* glsl */ `
      varying vec3 vColor;
      void main() {
        float r = length(gl_PointCoord - .5) * 2.;
        gl_FragColor = vec4(vColor * smoothstep(1., 0., r) * 3.4, 1.);
        // finish
      }`;
    this.points = new Points(g, glowMaterial(env, 'fireworks', vertex, fragment, { uAt: { value: this.at }, uLook: { value: this.look }, uPixel: this.pixel }));
    this.points.frustumCulled = false;
    this.points.renderOrder = 7;
    this.points.visible = false;
  }

  setPixelScale(scale: number): void {
    this.pixel.value = scale;
  }

  set(amount: number): void {
    this.amount = amount;
    this.points.visible = amount > 0.01;
  }

  update(): void {
    const now = this.env.uniforms.uTime.value;
    while (this.pending.length && this.pending[0].time <= now) {
      const burst = this.pending.shift();
      if (burst) this.onBurst(burst.at);
    }
    if (this.amount < 0.5 || now < this.nextLaunch) return;
    const a = lerp(-0.75, 0.75, Math.random());
    const far = lerp(95, 165, Math.random());
    const at = new Vector3(Math.sin(a) * far, lerp(38, 82, Math.random()), -Math.cos(a) * far);
    const tint = TINTS[Math.floor(Math.random() * TINTS.length)];
    this.at[this.slot].set(at.x, at.y, at.z, now);
    this.look[this.slot].set(tint[0], tint[1], tint[2], Math.floor(Math.random() * 3));
    this.slot = (this.slot + 1) % SHELLS;
    this.pending.push({ time: now + CLIMB, at });
    this.nextLaunch = now + lerp(0.35, 1.25, Math.random());
  }
}
