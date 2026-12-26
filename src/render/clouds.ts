import { Matrix4, Vector2, Vector3, type Data3DTexture, type IUniform, type PerspectiveCamera } from 'three';
import type { Env } from './env';
import { Fullscreen } from './fullscreen';
import { ENV_UNIFORMS, SEEING, SKY } from './glsl';

/** Where the tops of the clouds are, for the clouds you can fall into and the layers drawn further away. */
export const CLOUD_TOPS = /* glsl */ `
uniform highp sampler3D uNoise;
uniform float uSwell;
uniform float uPart;
const float CEILING = 88.;

/** Low around the shell, piled into towers further out. */
float cloudTop(vec2 xz) {
  vec2 p = vec2(xz.x, xz.y - uTravel);
  float broad = textureLod(uNoise, vec3(p * .00105, .13), 0.).b;
  float rolling = textureLod(uNoise, vec3(p.yx * .0036 + .4, .57), 0.).b;
  float away = length(xz * vec2(1., .82));
  float valley = smoothstep(70., 330., away);
  float towers = pow(smoothstep(.5, .74, broad), 1.35) * valley * 98.;
  float sea = mix(-19., -10., smoothstep(.3, .7, rolling)) + valley * 7.;
  // The head pushes the clouds up as it rises through them.
  vec2 off = xz - vec2(0., -54.);
  float breach = exp(-dot(off, off) / 340.);
  if (uPart * breach > .2) breach *= .45 + 1.1 * textureLod(uNoise, vec3(xz * .019, .31 + uTime * .012), 0.).r;
  return sea + towers + uSwell + uPart * breach;
}
`;

/** The solid layer further away begins deep below the marched clouds, at this share of the distance where they start to thin out. */
export const BEGINS_BELOW = 0.75;

const MARCH = /* glsl */ `
precision highp float;
${ENV_UNIFORMS}
${SKY}
${CLOUD_TOPS}
${SEEING}
uniform mat4 uInverseProjection;
uniform mat4 uCameraWorld;
uniform vec3 uEye;
uniform vec2 uResolution;
uniform float uFrame;
uniform float uDensity;
uniform float uVeil;
uniform float uAbove;

const int STEPS = STEP_COUNT;
/** Steps lengthen with distance by this much. Jitter and time smooth out what they miss. */
const float GROWTH = .022;

float shapeAt(vec3 p, float below, bool fine) {
  vec3 q = vec3(p.x, p.y * 1.25, p.z - uTravel);
  vec4 n = textureLod(uNoise, q * .0085, 0.);
  float d = clamp(below / 17., 0., 1.) - (1. - n.r) * .92;
  if (d <= 0.) return 0.;
  if (fine) {
    float e = textureLod(uNoise, q * .041 + vec3(0., -uTime * .006, 0.), 0.).g;
    d -= (1. - e) * .3 * (1. - smoothstep(.1, .7, d));
  }
  return clamp(d * 2.6, 0., 1.);
}

float densityAt(vec3 p, bool fine) {
  float below = cloudTop(p.xz) - p.y;
  return below <= 0. ? 0. : shapeAt(p, below, fine);
}

/** Sunlight that survives the trip into the cloud. */
float sunReach(vec3 p) {
  float depth = densityAt(p + uSunDir * 5., true) * 6.;
  depth += densityAt(p + uSunDir * 14., false) * 11.;
  depth += densityAt(p + uSunDir * 34., false) * 24.;
  return exp(-depth * .085) * .82 + exp(-depth * .018) * .18;
}

float hazeAt(float t) {
  return 1. - exp(-t * uFog * .85);
}

float grain(vec2 pixel) {
  return fract(52.9829189 * fract(dot(pixel + uFrame * 5.588238, vec2(.06711056, .00583715))));
}

void main() {
  vec4 far_ = uInverseProjection * vec4(vUv * 2. - 1., 1., 1.);
  vec3 viewRay = far_.xyz / far_.w;
  vec3 rd = normalize(mat3(uCameraWorld) * viewRay);
  float rawDepth = depthAt(vUv);
  vec4 hit = uInverseProjection * vec4(vUv * 2. - 1., rawDepth * 2. - 1., 1.);
  float solid = rawDepth >= 1. ? uHandOver.y : length(hit.xyz / hit.w);

  // Nothing above the ceiling, so start where the ray first dips below it.
  float t = 0.;
  float ceiling = CEILING + max(uSwell, 0.);
  if (uEye.y > ceiling) {
    if (rd.y >= 0.) { gl_FragColor = vec4(0., 0., 0., 1.); return; }
    t = (uEye.y - ceiling) / -rd.y;
  }
  float end = min(solid, uHandOver.y);
  if (rd.y > 0.) end = min(end, (ceiling - uEye.y) / rd.y);

  float towardSun = max(dot(rd, uTrueSun), 0.);
  float silver = pow(towardSun, 9.) * 1.5 + pow(towardSun, 2.) * .22;
  vec3 air = airColor(rd);
  float jitter = grain(gl_FragCoord.xy);
  t += jitter * max(2., t * GROWTH);

  vec3 color = vec3(0.);
  float through = 1.;
  for (int i = 0; i < STEPS; i++) {
    if (t >= end || through < .015) break;
    vec3 p = uEye + rd * t;
    float above = p.y - cloudTop(p.xz);
    float stride = max(1.1, t * GROWTH);
    if (above > 0.) {
      // Outside the clouds the distance to their tops tells us how far we can safely leap.
      t += max(above * .62, stride) * (.92 + .16 * jitter);
      continue;
    }
    // However deep a hollow is, it has a floor.
    float d = max(shapeAt(p, -above, true), smoothstep(-22., -38., p.y)) * (1. - smoothstep(uHandOver.x, uHandOver.y, t));
    if (d > .004) {
      float reach = sunReach(p);
      float height = smoothstep(-34., 46., p.y);
      vec3 shaded = uCloudShade * (.62 + .5 * height);
      vec3 lit = uCloudLit * (.86 + .3 * height);
      vec3 c = mix(shaded, lit, clamp(reach * 1.18, 0., 1.));
      c += uSunColor * silver * reach * .2;
      c += vec3(.7, .82, 1.) * uFlash * (.4 + .6 * height);
      c = mix(c, air, hazeAt(t));
      float absorbed = 1. - exp(-d * uDensity * stride);
      color += c * absorbed * through;
      through *= 1. - absorbed;
    }
    t += stride * (.92 + .16 * jitter);
  }
  // Looking down with nothing drawn behind it, there is still more cloud. Nor is there much behind the layers further away while they fade in.
  float open = rawDepth >= 1. ? 1. : solid > uHandOver.x * ${BEGINS_BELOW} ? 1. - uAbove : 0.;
  if (rd.y < 0. && open > 0. && through > .015) {
    float sea = max(t, (uEye.y + 12. - min(uSwell, 0.)) / max(-rd.y, .0004));
    vec3 c = mix(cloudBeneath(), air, hazeAt(sea));
    float more = bankAt(sea) * open;
    color += c * more * through;
    through *= 1. - more;
  }
  gl_FragColor = vec4(color * uVeil, mix(1., through, uVeil));
}
`;

/** Rays close to the horizon run out of steps soon after this, in metres. */
const MARCHED_UNTIL = 190;
const HAND_OVER = 140;

export class CloudSea {
  readonly pass: Fullscreen;
  readonly uniforms = {
    uNoise: { value: null as Data3DTexture | null },
    uSwell: { value: 0 },
    uPart: { value: 0 },
    uDepth: { value: null } as IUniform,
    /** The nearest and furthest the camera draws, in metres. */
    uRange: { value: new Vector2() },
    uInverseProjection: { value: new Matrix4() },
    uCameraWorld: { value: new Matrix4() },
    uEye: { value: new Vector3() },
    uResolution: { value: new Vector2() },
    uFrame: { value: 0 },
    uDensity: { value: 0.16 },
    /** 1 with clouds, 0 in realms that have none. */
    uVeil: { value: 1 },
    /** Whether the eye is above the layered clouds, which look wrong from below, 0..1. */
    uAbove: { value: 1 },
    /** Between these distances the marched clouds give way to the layered ones. */
    uHandOver: { value: new Vector2() },
  };

  constructor(env: Env, noise: Data3DTexture, steps: number) {
    this.uniforms.uNoise.value = noise;
    this.pass = new Fullscreen('cloud sea', MARCH, { ...env.uniforms, ...this.uniforms });
    this.pass.material.defines = { STEP_COUNT: steps };
  }

  /** Marched clouds up close, or layers of mesh all the way. */
  set marched(on: boolean) {
    this.uniforms.uHandOver.value.set(on ? MARCHED_UNTIL : -2, on ? MARCHED_UNTIL + HAND_OVER : -1);
  }

  get marched(): boolean {
    return this.uniforms.uHandOver.value.y > 0;
  }

  aim(camera: PerspectiveCamera, frame: number): void {
    this.uniforms.uInverseProjection.value.copy(camera.projectionMatrixInverse);
    this.uniforms.uCameraWorld.value.copy(camera.matrixWorld);
    this.uniforms.uEye.value.setFromMatrixPosition(camera.matrixWorld);
    this.uniforms.uRange.value.set(camera.near, camera.far);
    this.uniforms.uFrame.value = frame % 64;
  }
}
