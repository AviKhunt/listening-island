import { AdditiveBlending, BufferAttribute, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, NormalBlending, ShaderMaterial, type DataTexture, type IUniform, type Side } from 'three';
import type { Env } from '../render/env';
import { ENV_UNIFORMS, NOISE, SEASONAL, SKY } from '../render/glsl';
import { seeded } from '../shared/math';
import { LAND } from './land';

/**
 * Small things carried by the air: rain, snow, petals, leaves, pollen, bubbles.
 * They live in a box that travels with the visitor, wrapping at its edges.
 */
interface DriftKind {
  readonly name: string;
  readonly count: number;
  /** Size of the box in metres. */
  readonly box: readonly [number, number, number];
  /** GLSL: sets `vec3 p` (offset travelled), `vec2 size`, `float show` 0..1. Has `s` (seed) and `time`. */
  readonly motion: string;
  /** GLSL: the quad's axes `right` and `rise`, in world space. Has `toEye`. */
  readonly pose: string;
  /** GLSL: sets `vec4 c` from `uv` (-1..1) and `s`. */
  readonly look: string;
  readonly side?: Side;
  /** Adds light instead of covering what is behind. */
  readonly glowing?: boolean;
}

const RAIN: DriftKind = {
  name: 'rain',
  count: 5200,
  box: [36, 24, 36],
  motion: `vec3 v = vec3(uWind.x * uWind.z * 5., -24. - s.w * 6., uWind.y * uWind.z * 5.); p = v * time; size = vec2(.0075, .42 + s.w * .3); show = step(s.x, uAmount);`,
  pose: `vec3 fall = normalize(vec3(uWind.x * uWind.z * 5., -26., uWind.y * uWind.z * 5.)); rise = -fall; right = normalize(cross(rise, toEye));`,
  look: `c = vec4(mix(uAmbientSky * 1.5, uHorizon, .45) + uSunColor * .05 + uFlash * .8, .3 * smoothstep(1., .2, abs(uv.x)) * smoothstep(1., .3, abs(uv.y)));`,
};

const SNOW: DriftKind = {
  name: 'snow',
  count: 6500,
  box: [34, 20, 34],
  motion: `p = vec3(uWind.x * uWind.z * 2.2, -1.15 - s.w * .8, uWind.y * uWind.z * 2.2) * time + vec3(sin(time * .8 + s.w * 40.), 0., cos(time * .7 + s.x * 40.)) * .55; size = vec2(.014 + s.w * s.w * .03); show = step(s.x, uAmount);`,
  pose: `right = normalize(cross(vec3(0., 1., 0.), toEye)); rise = cross(toEye, right);`,
  look: `c = vec4(uAmbientSky * 1.35 + uSunColor * .32 + .04, .92 * smoothstep(1., .35, length(uv)));`,
};

const PETALS: DriftKind = {
  name: 'petals',
  count: 520,
  box: [44, 17, 44],
  side: DoubleSide,
  motion: `p = vec3(uWind.x * uWind.z * 2.6, -.62 - s.w * .5, uWind.y * uWind.z * 2.6) * time + vec3(sin(time * 1.1 + s.w * 50.), sin(time * .9 + s.x * 30.) * .4, cos(time * .8 + s.z * 50.)) * .9; size = vec2(.055, .075) * (.7 + s.w * .7) * mix(1., 1.55, uSeason.z); show = step(s.x, uAmount * (uSeason.x + uSeason.z));`,
  pose: `float a = time * (1.4 + s.w * 2.) + s.z * 20., b = time * (1. + s.x * 2.) + s.w * 20.; right = vec3(cos(a) * cos(b), sin(b), sin(a) * cos(b)); rise = normalize(cross(right, vec3(sin(a * .7), cos(b * .8), cos(a))));`,
  look: `float x = abs(uv.x), soft = max(fwidth(uv.x), .015), near = smoothstep(.3, .08, fwidth(uv.y));
    // From where it was attached up to its tip, and how far it reaches to either side there.
    float up, wide; vec3 base;
    if (fract(s.w * 7.) < uSeason.z / max(uSeason.x + uSeason.z, .01)) {
      up = (uv.y + .66) / 1.66;
      wide = max(.66 * pow(max(sin(3.14 * pow(max(up, 0.), .72)), 0.), .85) * (1. + .07 * sin(up * 44.)), up < .1 ? .05 : 0.);
      float veins = max(smoothstep(.09, .02, x), .7 * smoothstep(.13, .02, abs(fract((uv.y - x * .8) * 4.) - .5)));
      base = mix(vec3(.72, .2, .04), vec3(.92, .55, .08), s.w) * (.8 + .35 * fract(s.z * 9.) + .2 * uv.x);
      base = mix(base, base * vec3(1.35, 1.25, .9) + .04, veins * near * .75);
    } else {
      up = (uv.y + 1.) * .5;
      wide = up > .97 - .16 * exp(-uv.x * uv.x * 70.) ? 0. : .7 * pow(max(sin(3.14 * pow(up, 1.7)), 0.), .6);
      base = mix(vec3(.96, .62, .72), vec3(1., .86, .88), clamp(s.w * .6 + up * .55, 0., 1.)) * (.93 + .1 * uv.x);
    }
    float edge = smoothstep(-soft, soft, wide - x); if (edge < .03) discard;
    float through = pow(max(dot(-toEyeV, uSunDir), 0.), 4.);
    c = vec4(base * (uSunColor * (.5 + .5 * through) + uAmbientSky * .75), edge);`,
};

/** Dust and pollen that only show when they catch the light. Embers of stars in space, plankton in the sea. */
const MOTES: DriftKind = {
  name: 'motes',
  glowing: true,
  count: 700,
  box: [26, 11, 26],
  motion: `p = vec3(uWind.x * uWind.z * .5, .03, uWind.y * uWind.z * .5) * time + vec3(sin(time * .5 + s.w * 50.), sin(time * .37 + s.x * 40.), cos(time * .43 + s.z * 50.)) * .7; size = vec2(.012 + s.w * .016) * (1. - uRealm.x * .35 + uRealm.y * .5); show = step(s.x, uAmount);`,
  pose: `right = normalize(cross(vec3(0., 1., 0.), toEye)); rise = cross(toEye, right);`,
  look: `float glint = .35 + .65 * pow(.5 + .5 * sin(uTime * (1. + s.w * 2.) + s.z * 60.), 3.);
    float toSun = pow(clamp(dot(-toEyeV, uSunDir), 0., 1.), 5.);
    vec3 dust = uSunColor * (.05 + toSun * 1.1);
    dust = mix(dust, mix(vec3(.5, .7, 1.), vec3(1., .8, .5), s.w) * .8, uRealm.x);
    dust = mix(dust, vec3(.35, .8, .75) * .5, uRealm.y);
    c = vec4(dust * glint, smoothstep(1., .0, length(uv)) * .85);`,
};

const BUBBLES: DriftKind = {
  name: 'bubbles',
  count: 420,
  box: [38, 26, 38],
  motion: `p = vec3(0., 1.1 + s.w * 1.7, 0.) * time + vec3(sin(time * 1.6 + s.w * 50.), 0., cos(time * 1.4 + s.z * 50.)) * .22; size = vec2(.03 + pow(s.w, 5.) * .16); show = step(s.x, uAmount);`,
  pose: `right = normalize(cross(vec3(0., 1., 0.), toEye)); rise = cross(toEye, right);`,
  look: `float r = length(uv); if (r > 1.) discard; float rim = smoothstep(.62, .98, r); float spark = smoothstep(.3, .1, length(uv - vec2(-.38, .42)));
    c = vec4(mix(uMiddle, vec3(.8, 1., .98), .6) * (rim * .9 + .06) + spark, rim * .65 + spark * .9 + .05);`,
};

const VERTEX = (k: DriftKind) => /* glsl */ `
${ENV_UNIFORMS}
${NOISE}
${SEASONAL}
${LAND}
uniform float uAmount;
attribute vec4 seed;
varying vec2 vUv;
varying vec4 vSeed;
varying vec3 vToEye;
varying vec3 vWorld;
void main() {
  const vec3 BOX = vec3(${k.box.map((v) => v.toFixed(1)).join(', ')});
  vec4 s = seed;
  float time = uTime;
  vec3 p = vec3(0.); vec2 size = vec2(.05); float show = 1.;
  ${k.motion}
  vec3 eye = cameraPosition;
  vec3 at = eye + mod(s.yzw * vec3(1., 7.13, 13.7) * BOX + p - eye, BOX) - BOX * .5;
  vec3 toEye = normalize(eye - at);
  vec3 right = vec3(1., 0., 0.), rise = vec3(0., 1., 0.);
  ${k.pose}
  vec3 edge = abs(at - eye) / (BOX * .5);
  size *= show * smoothstep(1., .86, max(edge.x, max(edge.y, edge.z)));
  // Nothing falls through the ground.
  float floor_ = landAt(at.xz).x;
  size *= step(floor_, at.y);
  vWorld = at + right * position.x * size.x + rise * position.y * size.y;
  vUv = position.xy; vSeed = s; vToEye = toEye;
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.);
}`;

const FRAGMENT = (k: DriftKind) => /* glsl */ `
${ENV_UNIFORMS}
${NOISE}
${SKY}
varying vec2 vUv;
varying vec4 vSeed;
varying vec3 vToEye;
varying vec3 vWorld;
void main() {
  vec2 uv = vUv; vec4 s = vSeed; vec3 toEyeV = vToEye; vec4 c = vec4(1.);
  ${k.look}
  gl_FragColor = vec4(${k.glowing ? 'c.rgb' : 'aerial(c.rgb, vWorld, cameraPosition)'}, c.a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export class Drift {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly amount: IUniform<number> = { value: 0 };

  constructor(env: Env, kind: DriftKind, land: IUniform<DataTexture>, share: number) {
    const count = Math.round(kind.count * share);
    const g = new InstancedBufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('seed', new InstancedBufferAttribute(Float32Array.from({ length: count * 4 }, seeded(kind.count)), 4));
    g.instanceCount = count;
    const material = new ShaderMaterial({ name: kind.name, vertexShader: VERTEX(kind), fragmentShader: FRAGMENT(kind), transparent: true, depthWrite: false, side: kind.side ?? DoubleSide, blending: kind.glowing ? AdditiveBlending : NormalBlending });
    Object.assign(material.uniforms, env.uniforms, { uAmount: this.amount, uLand: land });
    this.mesh = new Mesh(g, material);
    this.mesh.name = kind.name;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    this.mesh.visible = false;
  }

  set(amount: number): void {
    this.amount.value = amount;
    this.mesh.visible = amount > 0.01;
  }
}

export const DRIFTS = { RAIN, SNOW, PETALS, MOTES, BUBBLES } as const;
