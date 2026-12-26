import {
  FrontSide,
  ShaderMaterial,
  UniformsLib,
  UniformsUtils,
  type IUniform,
  type Side,
} from 'three';
import type { Env } from './env';
import { CAUSTICS, ENV_UNIFORMS, NOISE, SEASONAL, SKY } from './glsl';

/**
 * A material described only by what makes it different: how its vertices move
 * and what its surface looks like. Light, shadow, fog and tone are added here,
 * so grass, water, bark and skin all sit in the same painting.
 */
export interface Paint {
  readonly name: string;
  /** Attributes, varyings and helpers for the vertex stage. */
  readonly vertexHead?: string;
  /** Edits `P` (position) and `N` (normal) in object space. */
  readonly vertex?: string;
  /** Edits `W` (world position) after the model transform. */
  readonly vertexWorld?: string;
  readonly surfaceHead?: string;
  /** Fills in the `Surface s`. */
  readonly surface: string;
  readonly uniforms?: Record<string, IUniform>;
  readonly defines?: Record<string, string | number>;
  readonly side?: Side;
  readonly transparent?: boolean;
  readonly depthWrite?: boolean;
  /** Skips sun shadows, for things too small or too far for them to matter. */
  readonly unshadowed?: boolean;
}

const vertexSource = (p: Paint, depthOnly: boolean): string => /* glsl */ `
#include <common>
${depthOnly ? '' : '#include <shadowmap_pars_vertex>'}
${ENV_UNIFORMS}
${NOISE}
${SEASONAL}
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec3 vLocal;
varying vec2 vUv2;
${p.vertexHead ?? ''}
void main() {
  vec3 P = position;
  vec3 N = normal;
  #ifdef USE_INSTANCING
    P = (instanceMatrix * vec4(P, 1.)).xyz;
    N = mat3(instanceMatrix) * N;
  #endif
  vLocal = position;
  vUv2 = uv;
  ${p.vertex ?? ''}
  vec4 worldPosition = modelMatrix * vec4(P, 1.);
  vec3 W = worldPosition.xyz;
  vNormalW = normalize(mat3(modelMatrix) * N);
  ${p.vertexWorld ?? ''}
  worldPosition.xyz = W;
  vWorld = W;
  vec4 mvPosition = viewMatrix * worldPosition;
  gl_Position = projectionMatrix * mvPosition;
  ${
    depthOnly
      ? ''
      : `vec3 transformedNormal = mat3(viewMatrix) * vNormalW;
  #include <shadowmap_vertex>`
  }
}
`;

const LIGHTING = /* glsl */ `
${CAUSTICS}
struct Surface {
  vec3 albedo;
  vec3 normal;
  vec3 emissive;
  float gloss;       // 0 matte .. 1 wet
  float through;     // how much light passes through, for leaves and fins
  float ao;
  float alpha;
  float wrap;        // softens the shadow edge
};

#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0 && !defined(UNSHADOWED)
  #ifdef SHADOWMAP_TYPE_PCF
    float sunShadow() {
      DirectionalLightShadow k = directionalLightShadows[0];
      return getShadow(directionalShadowMap[0], k.shadowMapSize, k.shadowIntensity, k.shadowBias, k.shadowRadius, vDirectionalShadowCoord[0]);
    }
  #else
    /** For cards that get this wrong by themselves. Compares the sixteen nearest depths one by one, which makes the edge as soft. */
    float sunShadow() {
      DirectionalLightShadow k = directionalLightShadows[0];
      vec3 here = vDirectionalShadowCoord[0].xyz / vDirectionalShadowCoord[0].w;
      here.z += k.shadowBias;
      if (any(lessThan(here.xy, vec2(0.))) || any(greaterThan(here, vec3(1.)))) return 1.;
      vec2 at = here.xy * k.shadowMapSize - .5, within = fract(at);
      ivec2 corner = ivec2(floor(at)) - 1, last = ivec2(k.shadowMapSize) - 1;
      vec4 across = vec4(1. - within.x, 1., 1., within.x), along = vec4(1. - within.y, 1., 1., within.y);
      float lit = 0.;
      for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) {
        float depth = texelFetch(directionalShadowMap[0], clamp(corner + ivec2(x, y), ivec2(0), last), 0).r;
        lit += step(here.z, depth) * across[x] * along[y];
      }
      return mix(1., lit / 9., k.shadowIntensity);
    }
  #endif
#else
  float sunShadow() { return 1.; }
#endif

/** Soft patches of shade from clouds drifting overhead. */
float cloudShade(vec3 w) {
  vec2 p = (w.xz - uSunDir.xz / max(uSunDir.y, .25) * w.y) * .011 - vec2(0., uTravel * .011);
  float open_ = max(uRealm.x, uRealm.y);
  if (open_ > .99) return 1.;
  return mix(1., .5, smoothstep(.52, .76, noise2(p) * .7 + noise2(p * 2.7 + 5.) * .3) * (1. - open_));
}

vec3 light(Surface s, vec3 world, vec3 view) {
  float facing = dot(s.normal, uSunDir);
  float lit = smoothstep(-s.wrap, 1., facing);
  float shade = sunShadow() * cloudShade(world);
  vec3 sun = uSunColor * shade;
  if (uRealm.y > .01) sun *= mix(1., .4 + caustic((world.xz + world.y * .35) * .55), uRealm.y);

  // Light that enters the far side and glows out towards the eye.
  float back = pow(clamp(dot(view, -normalize(uSunDir + s.normal * .35)), 0., 1.), 3.) * .9 + clamp(-facing, 0., 1.) * .35;
  vec3 glow = s.albedo * sun * back * s.through;

  float up = s.normal.y * .5 + .5;
  vec3 ambient = mix(uAmbientGround, uAmbientSky, up) * s.ao;
  // Sky light grazing the silhouette keeps big shapes readable against the clouds.
  float rim = pow(1. - clamp(dot(s.normal, view), 0., 1.), 4.);
  ambient += airColor(reflect(-view, s.normal)) * rim * .32 * s.ao;

  vec3 h = normalize(uSunDir + view);
  float power = mix(12., 420., s.gloss * s.gloss);
  float spec = pow(clamp(dot(s.normal, h), 0., 1.), power) * (power * .012 + .05) * s.gloss * step(0., facing);
  float fresnel = .04 + .96 * pow(1. - clamp(dot(s.normal, view), 0., 1.), 5.);
  vec3 reflected = skyBase(reflect(-view, s.normal)) * fresnel * s.gloss * .8;

  vec3 flash = vec3(.75, .85, 1.) * uFlash * (.35 + .65 * up);
  return s.albedo * (sun * lit * .62 + ambient * .78 + flash) + glow + sun * spec + reflected * s.ao + s.emissive;
}
`;

const fragmentSource = (p: Paint): string => /* glsl */ `
#include <common>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
${ENV_UNIFORMS}
${NOISE}
${SKY}
${SEASONAL}
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec3 vLocal;
varying vec2 vUv2;
${LIGHTING}
${p.surfaceHead ?? ''}
void main() {
  Surface s;
  s.albedo = vec3(.5);
  s.normal = normalize(vNormalW) * (gl_FrontFacing ? 1. : -1.);
  s.emissive = vec3(0.);
  s.gloss = 0.;
  s.through = 0.;
  s.ao = 1.;
  s.alpha = 1.;
  s.wrap = .25;
  vec3 view = normalize(cameraPosition - vWorld);
  { ${p.surface} }
  vec3 color = light(s, vWorld, view);
  gl_FragColor = vec4(aerial(color, vWorld, cameraPosition), s.alpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const depthFragment = (p: Paint): string => /* glsl */ `
#include <common>
varying vec3 vWorld;
varying vec3 vNormalW;
varying vec3 vLocal;
varying vec2 vUv2;
${ENV_UNIFORMS}
${NOISE}
${SEASONAL}
#define DEPTH_ONLY
${p.surfaceHead ?? ''}
void main() {
  ${/discard/.test(p.surface) ? extractCutout(p.surface) : ''}
  gl_FragColor = vec4(1.);
}
`;

/** Surfaces mark their alpha test with these comments so shadows can reuse it. */
function extractCutout(surface: string): string {
  return surface.match(/\/\/ cutout([\s\S]*?)\/\/ end cutout/)?.[1] ?? '';
}

const lit = () => UniformsUtils.clone(UniformsLib.lights) as Record<string, IUniform>;

export function paint(env: Env, p: Paint): ShaderMaterial {
  const material = new ShaderMaterial({
    name: p.name,
    vertexShader: vertexSource(p, false),
    fragmentShader: fragmentSource(p),
    uniforms: lit(),
    defines: { ...p.defines, ...(p.unshadowed ? { UNSHADOWED: 1 } : {}) },
    lights: true,
    side: p.side ?? FrontSide,
    transparent: p.transparent ?? false,
    depthWrite: p.depthWrite ?? true,
  });
  // Assigned after construction because the constructor would copy these, and they must stay shared.
  Object.assign(material.uniforms, env.uniforms, p.uniforms);
  return material;
}

/** The matching shadow material: same movement, same cut-outs, depth only. */
export function paintShadow(env: Env, p: Paint): ShaderMaterial {
  const material = new ShaderMaterial({
    name: `${p.name} shadow`,
    vertexShader: vertexSource(p, true),
    fragmentShader: depthFragment(p),
    defines: { ...p.defines },
    side: p.side ?? FrontSide,
  });
  Object.assign(material.uniforms, env.uniforms, p.uniforms);
  return material;
}
